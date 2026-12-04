import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { describe, expect, test } from "vitest";
// TYPING GAP: @internal exports are stripped from the emitted .d.ts; runtime build is complete.
import * as internal from "../../../build/pdf/internal/index.js";

const { inspectPdf } = internal as any;

const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`../in/${name}`, import.meta.url)));

describe("pdf", () => {
	describe("internal", () => {
		describe("inspectPdf", () => {

			test("names every corrupt appearance stream in a classic-xref fixture", () => {
				const { corrupt, encrypted } = inspectPdf(fixture("Tjut!.pdf"));
				expect(encrypted).toBe(false);
				expect(corrupt.map((c: any) => c.obj)).toEqual([9603, 9604, 9605, 9606, 9607, 9608, 9609, 9610, 9611]);
				expect(corrupt.every((c: any) => c.kind === "appearance")).toBe(true);
			});

			test("classifies through xref streams and ObjStm-compressed annotation dicts", () => {
				const { corrupt } = inspectPdf(fixture("Nitrobytev2.pdf"));
				const appearance = corrupt.filter((c: any) => c.kind === "appearance");
				expect(appearance.length).toBeGreaterThan(10);
				expect(corrupt.map((c: any) => c.obj)).toContain(769);
			});

			test("healthy fixtures inspect clean", () => {
				expect(inspectPdf(fixture("BudMastercraft.pdf")).corrupt).toEqual([]);
				expect(inspectPdf(fixture("1264091676897448063.pdf")).corrupt).toEqual([]);
			});

			test("flags encrypted documents", () => {
				const buffer = Buffer.from("%PDF-1.4\ntrailer << /Encrypt 5 0 R >>\n%%EOF", "latin1");
				expect(inspectPdf(buffer)).toEqual({ corrupt:[], encrypted:true });
			});

			test("flags streams with bad zlib headers via the linear fallback", () => {
				// no xref chain here, so every "N G obj" token is validated as a candidate instead.
				const buffer = Buffer.from("%PDF-1.4\n1 0 obj << /Filter/FlateDecode /Length 9 >> stream\nZZZZZZZZZ\nendstream\nendobj\n", "latin1");
				const { corrupt } = inspectPdf(buffer);
				expect(corrupt.length).toBe(1);
				expect(corrupt[0]).toMatchObject({ obj:1, kind:"other" });
			});

			test("deep scans add no false positives to a healthy xref-resolved document", () => {
				const clean = inspectPdf(fixture("Tjut!.pdf")).corrupt.map((c: any) => c.obj);
				const deep = inspectPdf(fixture("Tjut!.pdf"), { scanAll:true }).corrupt.map((c: any) => c.obj);
				expect(deep).toEqual(clean);
			});

			test("classifies appearance refs from inline /AP dicts", () => {
				const buffer = Buffer.from("%PDF-1.4\n1 0 obj << /Filter/FlateDecode >> stream\nZZZZZZZZZ\nendstream\nendobj\n2 0 obj << /Type/Annot /AP << /N 1 0 R >> >>\n", "latin1");
				expect(inspectPdf(buffer).corrupt[0]?.kind).toBe("appearance");
			});

			test("classifies form xobject refs from inline resource dicts", () => {
				const buffer = Buffer.from("%PDF-1.4\n1 0 obj << /Filter/FlateDecode >> stream\nZZZZZZZZZ\nendstream\nendobj\n2 0 obj << /XObject << /Fm1 1 0 R >> >>\n", "latin1");
				expect(inspectPdf(buffer).corrupt[0]?.kind).toBe("xobject");
			});

			test("reports stream byte positions so repairPdf can patch in place", () => {
				const [first] = inspectPdf(fixture("Tjut!.pdf")).corrupt;
				expect(first.start).toBeGreaterThan(0);
				expect(first.len).toBeGreaterThanOrEqual(7);
			});

			test("tolerates truncated /Length when the stream inflates to endstream", () => {
				// pdf.js reads to endstream, not /Length; a valid deflate stream shorter than its declared
				// Length must not be reported corrupt just because the declared size lies.
				const data = deflateSync(Buffer.from("q Q\n"));
				const body = `1 0 obj << /Filter/FlateDecode /Length 99 >> stream\n${data.toString("latin1")}\nendstream\nendobj`;
				const buffer = Buffer.from(`%PDF-1.4\n${body}\n`, "latin1");
				expect(inspectPdf(buffer).corrupt).toEqual([]);
			});

		});
	});
});
