import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { tagLiterals } from "@rsc-tools/dev-scripts";
import { Logger, error } from "@rsc-utils/logger-utils";
import { beforeAll, afterAll, describe, expect, test } from "vitest";
import { PdfCacher, PdfJsonManager } from "../../build/index.js";

function toTestFileUrl(name: string): string {
	return new URL(`./in/${name}`, import.meta.url).href;
}

let scratch: string;

beforeAll(() => {
	Logger.init({ dev:true });
	scratch = mkdtempSync(join(tmpdir(), "cache-utils-pdf-"));
	PdfCacher.globalCachePath = join(scratch, "cache");
});

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
	PdfCacher.globalCachePath = undefined;
});

describe("pdf", () => {
	describe("PdfCacher", () => {

		const tests = [
			{ url:"https://code.rpgsage.app/test/pdf/pathbuilder-2e-mal-level-4.pdf", values:[{ key:"CharacterName",value:"Malken'throp (Mal)"}] },
			{ url:toTestFileUrl("BudMastercraft.pdf"), values:[{ key:"text_1wgcm", value:"Character Name" }] },
		];

		tests.forEach(({ url, values }) => {

			const testFields = (fieldManager: any) => {
				values.forEach(({ key, value }) => {
					expect(fieldManager.getValue(key)).toBe(value);
				});
			};

			describe(url, () => {

				test(tagLiterals`await PdfCacher.read(${url}).catch(error)`, async () => {
					const content = await PdfCacher.read(url).catch(error);
					expect(content).toBeDefined();
					const jsonManager = PdfJsonManager.from(content as any);
					expect(jsonManager).toBeDefined();
					expect(jsonManager.hasAllSnippets("Hit%20Points")).toBe(true);
					testFields(jsonManager.fields);
				}, 15*1000);

				test(tagLiterals`await PdfCacher.readFields(${url}).catch(error)`, async () => {
					const fieldManager = await PdfCacher.readFields(url).catch(error);
					expect(fieldManager).toBeDefined();
					testFields(fieldManager);
				}, 15*1000);

			});
		});

		describe("local fixtures", () => {

			test("PdfCacher.createManager reads text and checkbox fields from a character sheet", async () => {
				const manager = await PdfCacher.createManager(toTestFileUrl("1264091676897448063.pdf"));
				expect(manager).toBeDefined();
				expect(manager!.getString("Character_Name")).toBe("Todd Campbell");
				expect(manager!.isChecked("Ale_1")).toBe(true);
			}, 15*1000);

			test("PdfCacher.read repairs corrupt fixtures and parses them", async () => {
				// Tjut!.pdf carries truncated widget-appearance streams that kill pdf2json silently (the inflate
				// error escapes an uncaught .then callback, so neither dataReady nor dataError ever fires).
				// Inspection neutralizes them before caching; the document then parses with its data intact.
				const manager = await PdfCacher.createManager(toTestFileUrl("Tjut!.pdf"));
				expect(manager.json?.Pages?.length).toBe(4);
				expect(manager.fields.isEmpty).toBe(false);
			}, 15*1000);

			test("PdfCacher.read repairs through xref streams and compressed annotation dicts", async () => {
				// Nitrobytev2.pdf is PDF 1.5+: xref streams, and its /AP dicts hide inside ObjStm object
				// streams. Detection still finds and neutralizes the appearance damage.
				const manager = await PdfCacher.createManager(toTestFileUrl("Nitrobytev2.pdf"));
				expect(manager.json?.Pages?.length).toBe(2);
			}, 15*1000);

			test("PdfCacher.readFields repairs corrupt fixtures", async () => {
				const fields = await PdfCacher.readFields(toTestFileUrl("Tjut!.pdf"));
				expect(fields?.isEmpty).toBe(false);
			}, 15*1000);

			test("PdfCacher.read blocks encrypted documents it cannot repair", async () => {
				const encryptedPath = join(scratch, "encrypted.pdf");
				writeFileSync(encryptedPath, "%PDF-1.4\ntrailer << /Encrypt 5 0 R >>\n%%EOF");
				const ex = await PdfCacher.read(`file://${encryptedPath}`).catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toMatch(/^Parse blocked: encrypted PDF: \d+$/);
			}, 15*1000);

			test("static conveniences resolve to undefined for a missing url", async () => {
				expect(await PdfCacher.read(undefined)).toBeUndefined();
				expect(await PdfCacher.readFields(undefined)).toBeUndefined();
				expect(await PdfCacher.createManager(undefined)).toBeUndefined();
			});

			test("PdfCacher.read rejects when the url cannot be cached", async () => {
				const ex = await new PdfCacher("file:///no-such-dir/missing.pdf").read().catch(ex => ex);
				expect(ex).toBeInstanceOf(Error);
				expect((ex as Error).message).toMatch(/^No Cache to read: \d+$/);
			});

		});

	});
});
