import type { Optional } from "@rsc-utils/type-utils";
import { inspectPdf, type CorruptStream, type PdfInspectOptions } from "./inspectPdf.js";

export type PdfRepair = {
	/** The repaired bytes, or the original buffer itself when nothing was fixable. */
	buffer: Buffer;
	/** The streams that were neutralized; empty when the buffer came back untouched. */
	fixed: CorruptStream[];
	/** Copied from inspection; encrypted documents are detected but never repaired. */
	encrypted: boolean;
};

/** Kinds whose streams the bundled decoder cannot survive; fonts and unreferenced damage are left alone. */
const fixableKinds = new Set(["appearance", "content", "xobject"]);

/** Smallest neutralization payload: 2-byte zlib header + final empty stored block; anything shorter is skipped. */
const MinStreamLen = 7;

/**
 * @internal
 * Detects corrupt FlateDecode streams (see inspectPdf) and, where possible, repairs the document so it can be
 * parsed: each fixable stream is replaced in place with a valid EMPTY deflate stream of identical byte length -
 * zlib header, then one final stored block decoding to zero bytes; the decoder stops at end-of-data and never
 * reads the remaining garbage. Because lengths are preserved, xref offsets stay valid and no structure is
 * rewritten. What survives: AcroForm field values (/V entries, untouched), every healthy page's text, and all
 * non-corrupt resources. What is lost: the rendering of the corrupt streams themselves, which was unreadable
 * anyway - blank appearances instead of a document that never parses at all.
 */
export function repairPdf(pdfBuffer: Buffer, opts?: PdfInspectOptions): PdfRepair {
	const { corrupt, encrypted } = inspectPdf(pdfBuffer, opts);

	const fixable = corrupt.filter(({ kind }) => fixableKinds.has(kind));
	if (!fixable.length) {
		return { buffer:pdfBuffer, fixed:[], encrypted };
	}

	const patched = Buffer.from(pdfBuffer);
	for (const stream of fixable) {
		if (stream.len < MinStreamLen) continue;
		writeEmptyDeflate(patched, stream.start);
	}

	const fixed = fixable.filter(({ len }) => len >= MinStreamLen);
	return { buffer:fixed.length ? patched : pdfBuffer, fixed, encrypted };
}

/**
 * Overwrites the first bytes of a stream with a valid empty zlib/deflate stream: 78 01 passes the bundled
 * decoder's header checks (method 8, FCHECK %31, no FDICT), and 01 00 00 FF FF is a BFINAL stored block of
 * length zero - end-of-data, empty output. Bytes past the marker are never decoded.
 */
function writeEmptyDeflate(patched: Buffer, start: number): void {
	patched.writeUInt16BE(0x7801, start);
	patched[start + 2] = 0x01; // BFINAL=1, BTYPE=00 (stored), then LEN/NLEN of an empty block
	patched[start + 3] = 0x00;
	patched[start + 4] = 0x00;
	patched[start + 5] = 0xff;
	patched[start + 6] = 0xff;
}

/** Convenience for callers that only want the bytes: undefined when there was nothing to fix. */
export function repairedBuffer(pdfBuffer: Buffer, opts?: PdfInspectOptions): Optional<Buffer> {
	const { buffer, fixed } = repairPdf(pdfBuffer, opts);
	return fixed.length ? buffer : undefined;
}
