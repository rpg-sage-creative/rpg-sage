import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
// TYPING GAP: @internal exports are stripped from the emitted .d.ts; runtime build is complete.
import * as internal from "../../../build/pdf/internal/index.js";

const { inspectPdf, parsePdf, repairPdf } = internal as any;

const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`../in/${name}`, import.meta.url)));

let scratch: string;

beforeAll(() => {
	scratch = mkdtempSync(join(tmpdir(), "cache-utils-repair-"));
});

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
});

describe("pdf", () => {
	describe("internal", () => {
		describe("repairPdf", () => {

			test("neutralizes every fixable stream of a corrupt fixture", () => {
				const original = fixture("Tjut!.pdf");
				const { buffer, fixed, encrypted } = repairPdf(original);
				expect(encrypted).toBe(false);
				expect(fixed.length).toBe(9);
				expect(fixed.every((f: any) => f.kind === "appearance")).toBe(true);
				expect(buffer.length).toBe(original.length); // same-length payloads keep every xref offset valid
			});

			test("repaired documents inspect clean and parse with field values intact", async () => {
				const { buffer } = repairPdf(fixture("Tjut!.pdf"));
				expect(inspectPdf(buffer).corrupt).toEqual([]);

				const repairedPath = join(scratch, "Tjut-repaired.pdf");
				writeFileSync(repairedPath, buffer);

				const { json, parser } = await parsePdf(repairedPath);
				expect(json.Pages.length).toBe(4);
				const fields = parser.getAllFieldData();
				expect(fields.length).toBeGreaterThan(100); // AcroForm /V values survive; only rendering was lost
			});

			test("repairing is idempotent", () => {
				const once = repairPdf(fixture("Tjut!.pdf")).buffer;
				const twice = repairPdf(once);
				expect(twice.fixed).toEqual([]);
				expect(twice.buffer).toBe(once); // untouched: the same buffer instance comes back
			});

			test("healthy fixtures have nothing to fix", () => {
				for (const name of ["BudMastercraft.pdf", "1264091676897448063.pdf"]) {
					const original = fixture(name);
					const { buffer, fixed } = repairPdf(original);
					expect(fixed).toEqual([]);
					expect(buffer).toBe(original);
				}
			});

			test("repairs xref-stream fixtures through ObjStm-compressed annotation dicts", () => {
				const { buffer, fixed } = repairPdf(fixture("Nitrobytev2.pdf"));
				expect(fixed.filter((f: any) => f.kind === "appearance").length).toBeGreaterThan(10);
				expect(inspectPdf(buffer).corrupt.filter((c: any) => c.kind === "appearance")).toEqual([]);
			});

		});
	});
});
