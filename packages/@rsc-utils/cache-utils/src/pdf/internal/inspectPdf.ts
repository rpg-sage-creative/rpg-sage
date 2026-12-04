import { inflateRawSync } from "node:zlib";
import { isDefined, type Optional } from "@rsc-utils/type-utils";

/** How a corrupt stream is reached while parsing; appearance, content, and form-xobject streams are the ones pdf2json cannot survive. */
export type CorruptStreamKind = "appearance" | "content" | "xobject" | "font" | "other";

export type CorruptStream = {
	/** The object number owning the stream dictionary. */
	obj: number;
	/** How the corrupt stream is referenced in the document. */
	kind: CorruptStreamKind;
	/** Byte offset of the stream data, just past "stream"+EOL. */
	start: number;
	/** Length of the stream data region, up to the endstream keyword. */
	len: number;
};

export type PdfInspection = {
	/** Direct FlateDecode streams the bundled decoder cannot inflate; sorted by object number. */
	corrupt: CorruptStream[];
	/** True when the document declares an /Encrypt crypt filter. */
	encrypted: boolean;
};

export type PdfInspectOptions = {
	/** Also scan every "N G obj" token, not just xref-resolved objects; finds damage the xref chain hides. */
	scanAll?: boolean;
};

type DictRegion = { text:string; end:number; };

/**
 * @internal
 * Validates every direct FlateDecode stream against the same decode semantics as pdf2json's bundled decoder:
 * zlib header checked, deflate decoded, everything after the end-of-data marker (and the adler32 trailer) ignored.
 * A stream that fails here is one the parser will hit: corrupt annotation appearances kill it silently (the
 * inflate error escapes an uncaught .then callback, so neither dataReady nor dataError ever fires), while
 * corrupt page content surfaces later as a bare "Bad encoding" parser error. repairPdf consumes these findings
 * to neutralize what it can; positions are included so it never has to relocate a stream. Reference
 * dictionaries are indexed from plain objects and /ObjStm-compressed ones alike, so classification survives
 * PDF 1.5+ compression.
 */
export function inspectPdf(pdfBuffer: Buffer, opts?: PdfInspectOptions): PdfInspection {
	const latin = pdfBuffer.toString("latin1");

	const offsets = collectObjectOffsets(latin, pdfBuffer);
	if (!offsets.size || opts?.scanAll) {
		for (const [obj, offset] of collectLinearCandidates(latin)) {
			if (!offsets.has(obj)) offsets.set(obj, offset);
		}
	}

	const dicts = new Map<number, string>();
	const inflated = new Map<number, Buffer>();
	const corruptRegions: { obj:number; start:number; len:number }[] = [];

	for (const [obj, offset] of offsets) {
		if (!new RegExp(`^${obj}\\s+\\d+\\s+obj`).test(latin.slice(offset, offset + 24))) continue;
		const dict = readDictAt(latin, offset);
		if (!dict) continue;
		dicts.set(obj, dict.text);

		if (!/\/Filter\s*\/(FlateDecode|Fl)\b/.test(dict.text)) continue;
		const region = streamRegion(latin, pdfBuffer, dict);
		if (!region) continue;

		try {
			inflated.set(obj, inflateLikePdfJs(region.bytes));
		} catch {
			corruptRegions.push({ obj, start:region.start, len:region.bytes.length });
		}
	}

	addObjStmDicts(dicts, inflated);

	const index = buildReferrerIndex(dicts);
	const corrupt: CorruptStream[] = corruptRegions.map(({ obj, start, len }) => ({ obj, kind:classify(dicts, index, obj), start, len }));
	corrupt.sort((a, b) => a.obj - b.obj);

	return { corrupt, encrypted: /\/Encrypt\s+\d+\s+0\s+R/.test(latin) };
}

/** Walks startxref and its /Prev chain, merging classic xref tables and cross-reference streams; newest entry wins. */
function collectObjectOffsets(latin: string, data: Buffer): Map<number, number> {
	const offsets = new Map<number, number>();
	const seen = new Set<number>();

	let off: Optional<number> = startxrefOffset(latin);
	while (isDefined(off) && !seen.has(off)) {
		seen.add(off);
		const head = latin.slice(off, off + 32);

		if (/^xref\b/.test(head)) {
			for (const [obj, offset] of parseClassicXref(latin, off)) {
				if (!offsets.has(obj)) offsets.set(obj, offset);
			}
			const trailerEnd = latin.indexOf("startxref", off);
			off = numberIn(/\/Prev\s+(\d+)/, latin.slice(off, trailerEnd === -1 ? undefined : trailerEnd));
			continue;
		}

		if (/^\d+\s+\d+\s+obj/.test(head)) {
			const section = parseXrefStream(latin, data, off);
			if (!section) break;
			for (const [obj, offset] of section.entries) {
				if (!offsets.has(obj)) offsets.set(obj, offset);
			}
			off = numberIn(/\/Prev\s+(\d+)/, section.dict);
			continue;
		}

		break;
	}

	return offsets;
}

/** Fallback for documents whose xref chain will not parse: every "N G obj" token, validated per candidate. */
function collectLinearCandidates(latin: string): Map<number, number> {
	const offsets = new Map<number, number>();
	const token = /(?:^|[\r\n\s>])(\d+)\s+\d+\s+obj/g;
	let match: RegExpExecArray | null;
	while ((match = token.exec(latin))) {
		const obj = Number(match[1]);
		const offset = match.index + match[0].indexOf(`${obj}`);
		if (!offsets.has(obj)) offsets.set(obj, offset);
	}
	return offsets;
}

function startxrefOffset(latin: string): Optional<number> {
	const tail = latin.slice(Math.max(0, latin.lastIndexOf("startxref")));
	return numberIn(/startxref\s+(\d+)/, tail);
}

function parseClassicXref(latin: string, off: number): Map<number, number> {
	const map = new Map<number, number>();
	let p = off + 4; // past "xref"
	while (p < latin.length) {
		const lineEnd = latin.indexOf("\n", p);
		if (lineEnd === -1) break;
		const line = latin.slice(p, lineEnd).trim();
		p = lineEnd + 1;
		if (/^trailer\b/.test(line)) break;
		const sub = /^(\d+)\s+(\d+)$/.exec(line);
		if (!sub) continue;
		const start = Number(sub[1]);
		for (let i = 0, n = Number(sub[2]); i < n; i++) {
			const entry = latin.slice(p, p + 20);
			p += 20;
			const em = /^(\d{10})\s\d{5}\s(n)/.exec(entry);
			if (em) map.set(start + i, Number(em[1]));
		}
	}
	return map;
}

type XrefStreamSection = { entries:Map<number, number>; dict:string; };

/** Decodes a /Type/XRef cross-reference stream: W field widths, Index subsections, optional PNG predictor. */
function parseXrefStream(latin: string, data: Buffer, off: number): Optional<XrefStreamSection> {
	const dict = readDictAt(latin, off);
	if (!dict || !/\/Type\s*\/XRef\b/.test(dict.text)) return undefined;

	const region = streamRegion(latin, data, dict);
	if (!region) return undefined;

	let bytes: Buffer;
	try {
		bytes = inflateLikePdfJs(region.bytes);
	} catch {
		return undefined;
	}

	const w = numberList(/\/W\s*\[([^\]]+)\]/, dict.text);
	if (!w || w.length < 2) return undefined;
	while (w.length < 3) w.push(0);

	const parms = /\/DecodeParms\s*<<([^>]*[^>])?>>/.exec(dict.text);
	if (parms) {
		const predictor = numberIn(/\/Predictor\s+(\d+)/, parms[1]);
		if (predictor && predictor >= 10) {
			bytes = unfilterPng(bytes, numberIn(/\/Columns\s+(\d+)/, parms[1]) ?? w.reduce((a, b) => a + b, 0));
		}
	}

	const size = numberIn(/\/Size\s+(\d+)/, dict.text) ?? 0;
	const flat = numberList(/\/Index\s*\[([^\]]+)\]/, dict.text) ?? [0, size];
	const entries = new Map<number, number>();

	let row = 0;
	for (let i = 0; i + 1 < flat.length; i += 2) {
		let num = flat[i];
		for (let r = 0; r < flat[i + 1] && row < bytes.length; r++, num++) {
			const type = w[0] ? readField(bytes, row, 0, w[0]) : 1;
			if (type === 1) {
				entries.set(num, readField(bytes, row, w[0], w[1]));
			}
			row += w[0] + w[1] + w[2];
		}
	}

	return { entries, dict:dict.text };
}

/** Big-endian unsigned integer of width bytes at row offset. */
function readField(bytes: Buffer, row: number, pos: number, width: number): number {
	let value = 0;
	for (let i = 0; i < width; i++) {
		value = value * 256 + bytes[row + pos + i];
	}
	return value;
}

/** Reverses PNG row filters (predictors 10-15) over rows of columns bytes. */
function unfilterPng(bytes: Buffer, columns: number): Buffer {
	const rows = Math.floor(bytes.length / (columns + 1));
	const out = Buffer.alloc(rows * columns);
	const prev = Buffer.alloc(columns);

	let si = 0, di = 0;
	for (let r = 0; r < rows; r++) {
		const filter = bytes[si++];
		for (let x = 0; x < columns; x++) {
			const raw = bytes[si + x] ?? 0;
			let value = raw;
			if (filter === 1) {
				value = raw + (x ? out[di + x - 1] : 0);
			} else if (filter === 2) {
				value = raw + prev[x];
			} else if (filter === 3) {
				value = raw + ((x ? out[di + x - 1] : 0) + prev[x] >> 1);
			} else if (filter === 4) {
				const a = x ? out[di + x - 1] : 0, b = prev[x], c = x ? prev[x - 1] : 0;
				const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
				value = raw + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
			}
			out[di + x] = value & 0xff;
		}
		si += columns;
		out.copy(prev, 0, di, di + columns);
		di += columns;
	}

	return out.subarray(0, di);
}

/** Finds the "<<...>>" dictionary that opens just after "N G obj", tracking nested dictionaries. */
function readDictAt(latin: string, objOffset: number): Optional<DictRegion> {
	return readDictFrom(latin, objOffset, 40);
}

/** Depth-tracks nested "<<...>>" from the first "<<" found within maxGap bytes of searchStart. */
function readDictFrom(text: string, searchStart: number, maxGap: number): Optional<DictRegion> {
	const open = text.indexOf("<<", searchStart);
	if (open === -1 || open > searchStart + maxGap) return undefined;

	let depth = 0, i = open;
	while (i < text.length - 1) {
		if (text[i] === "<" && text[i + 1] === "<") {
			depth++; i += 2; continue;
		}
		if (text[i] === ">" && text[i + 1] === ">") {
			depth--; i += 2;
			if (depth === 0) return { text:text.slice(open, i), end:i };
			continue;
		}
		i++;
	}

	return undefined;
}

/** The raw bytes between "stream"+EOL and the matching endstream keyword, trailing EOL trimmed. */
function streamRegion(latin: string, data: Buffer, dict: DictRegion): Optional<{ bytes:Buffer; start:number }> {
	const keyword = /stream\r?\n/g;
	keyword.lastIndex = dict.end;
	const match = keyword.exec(latin);
	if (!match || match.index > dict.end + 10) return undefined;

	const start = match.index + match[0].length; // after the keyword and its EOL
	const end = latin.indexOf("endstream", start);
	if (end === -1) return undefined;

	let raw = data.subarray(start, end);
	while (raw.length && (raw[raw.length - 1] === 0x0a || raw[raw.length - 1] === 0x0d)) {
		raw = raw.subarray(0, raw.length - 1);
	}

	return { bytes:raw, start };
}

/** Mirrors the bundled FlateStream: validate the zlib header, decode deflate, ignore anything past EOD. */
function inflateLikePdfJs(raw: Buffer): Buffer {
	const cmf = raw[0], flg = raw[1];
	if (cmf === undefined || flg === undefined) {
		throw new Error("Invalid header in flate stream");
	}
	if ((cmf & 0x0f) !== 8 || (((cmf << 8) + flg) % 31) !== 0 || (flg & 0x20)) {
		throw new Error("Bad zlib header in flate stream");
	}
	return inflateRawSync(raw.subarray(2));
}

/** Extracts the embedded dictionaries of every /ObjStm stream we successfully inflated. */
function addObjStmDicts(dicts: Map<number, string>, inflated: Map<number, Buffer>): void {
	for (const [obj, dictText] of [...dicts]) {
		if (!/\/Type\s*\/ObjStm\b/.test(dictText)) continue;
		const bytes = inflated.get(obj);
		if (!bytes) continue;

		const count = numberIn(/\/N\s+(\d+)/, dictText);
		const first = numberIn(/\/First\s+(\d+)/, dictText);
		if (!count || !isDefined(first)) continue;

		const text = bytes.toString("latin1");
		const pairs = text.slice(0, first).trim().split(/\s+/).map(Number);
		for (let i = 0; i + 1 < pairs.length && i / 2 < count; i += 2) {
			const num = pairs[i];
			if (dicts.has(num)) continue;
			const dict = readDictFrom(text, first + pairs[i + 1], 80);
			if (dict) dicts.set(num, dict.text);
		}
	}
}

type ReferrerIndex = { appearance:Set<number>; xobject:Set<number>; content:Set<number> };

const refsTo = (re: RegExp, text: string): number[] => [...text.matchAll(re)].map(m => Number(m[1]));

/**
 * One pass over the indexed dictionaries collecting which objects /AP dictionaries (inline or indirect,
 * plain or ObjStm-compressed) and page /Contents entries point at. classify then answers with set lookups
 * instead of building a handful of object-number regexes per dictionary, per corrupt stream.
 */
function buildReferrerIndex(dicts: Map<number, string>): ReferrerIndex {
	const appearance = new Set<number>();
	const xobject = new Set<number>();
	const content = new Set<number>();

	// appearance streams are referenced from /AP dictionaries, inline or as a separate dict object:
	//   <</Type/Annot ... /AP 2919 0 R>> + `2919 0 obj <</N 9608 0 R>>`, or /AP << /N 9608 0 R >> inline.
	// form xobjects live in resource /XObject dictionaries the same way; both are lexed mid-page and fatal.
	const apInline = /\/AP\s*<<([^>]*)>>/g;
	const apIndirect = /\/AP\s+(\d+)\s+0\s+R/g;
	const xobjInline = /\/XObject\s*<<([^>]*)>>/g;
	const xobjIndirect = /\/XObject\s+(\d+)\s+0\s+R/g;
	const contentRef = /\/Contents\s*\[?\s*(\d+)\s+0\s+R/g;
	const anyRef = /(\d+)\s+0\s+R/g;
	const keyedRef = /\/[NRD]\s+(\d+)\s+0\s+R/g;

	for (const text of dicts.values()) {
		for (const body of [...text.matchAll(apInline)].map(m => m[1])) {
			for (const obj of refsTo(anyRef, body)) appearance.add(obj);
		}

		for (const dictObj of refsTo(apIndirect, text)) {
			for (const obj of refsTo(keyedRef, dicts.get(dictObj) ?? "")) appearance.add(obj);
		}

		for (const body of [...text.matchAll(xobjInline)].map(m => m[1])) {
			for (const obj of refsTo(anyRef, body)) xobject.add(obj);
		}

		for (const dictObj of refsTo(xobjIndirect, text)) {
			const target = dicts.get(dictObj) ?? "";
			for (const body of [...target.matchAll(xobjInline)].map(m => m[1])) {
				for (const obj of refsTo(anyRef, body)) xobject.add(obj);
			}
		}

		for (const obj of refsTo(contentRef, text)) content.add(obj);
	}

	return { appearance, xobject, content };
}

function classify(dicts: Map<number, string>, index: ReferrerIndex, obj: number): CorruptStreamKind {
	const own = dicts.get(obj) ?? "";
	if (/\/FontFile\d?\b|\/Length1\b/.test(own)) return "font";
	if (index.appearance.has(obj)) return "appearance";
	if (index.xobject.has(obj)) return "xobject";
	if (index.content.has(obj)) return "content";
	return "other";
}

function numberIn(re: RegExp, text: string): Optional<number> {
	const m = re.exec(text);
	return m ? Number(m[1]) : undefined;
}

function numberList(re: RegExp, text: string): Optional<number[]> {
	const m = re.exec(text);
	return m ? m[1].trim().split(/\s+/).map(Number) : undefined;
}
