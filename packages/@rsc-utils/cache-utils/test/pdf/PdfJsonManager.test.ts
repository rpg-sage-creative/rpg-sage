import { describe, expect, test } from "vitest";
import { PdfJsonManager } from "../../build/index.js";

const page = (over?: any) => ({ Fields:[], Boxsets:[], Texts:[], ...over });

describe("pdf", () => {
	describe("PdfJsonManager", () => {

		test("from(undefined) is undefined, empty, and field-less", () => {
			const manager = PdfJsonManager.from(undefined);
			expect(manager.isDefined).toBe(false);
			// DESIGN: isEmpty means "no keys" — a missing json has none.
			expect(manager.isEmpty).toBe(true);
			expect(manager.json).toBeUndefined();
			expect(manager.fields.isEmpty).toBe(true);
			expect(manager.title).toBeUndefined();
		});

		test("isEmpty means the json is missing or key-less", () => {
			expect(PdfJsonManager.from({} as any).isDefined).toBe(true);
			expect(PdfJsonManager.from({} as any).isEmpty).toBe(true);
			expect(PdfJsonManager.from({ Meta:{} } as any).isEmpty).toBe(false);
		});

		test("from(manager) reuses the source json", () => {
			const json = { Pages:[page()] };
			const source = PdfJsonManager.from(json as any);
			const copy = PdfJsonManager.from(source);
			expect(copy.json).toBe(json);
			expect(copy.isDefined).toBe(true);
		});

		test("title reads Meta.Title", () => {
			expect(PdfJsonManager.from({ Meta:{ Title:"Sheet" }, Pages:[] } as any).title).toBe("Sheet");
		});

		test("hasField and hasAllFields delegate to collected text fields", () => {
			const manager = PdfJsonManager.from({ Pages:[page({ Fields:[{ id:{ Id:"Name" }, T:{ Name:"alpha" }, V:"x" }] })] } as any);
			expect(manager.hasField("Name")).toBe(true);
			expect(manager.getString("Name")).toBe("x");
			expect(manager.hasAllFields("Name", "Nope")).toBe(false);
			expect(manager.hasAllFields("Name")).toBe(true);
		});

		test("getString is undefined for blank values", () => {
			const manager = PdfJsonManager.from({ Pages:[page({ Fields:[{ id:{ Id:"Name" }, T:{ Name:"alpha" }, V:"   " }] })] } as any);
			// collectTextFields trims to "", getValue maps blank to null, getString maps null to undefined.
			expect(manager.getString("Name")).toBeUndefined();
		});

		test("isChecked reflects collected checkbox fields", () => {
			const manager = PdfJsonManager.from({ Pages:[page({ Boxsets:[{ boxes:[
				{ id:{ Id:"Ale_1" }, T:{ Name:"box" }, checked:true }
			] }] })] } as any);
			expect(manager.isChecked("Ale_1")).toBe(true);
			expect(manager.isChecked("Nope")).toBe(false);
		});

		test("hasAllSnippets matches raw text", () => {
			const manager = PdfJsonManager.from({ Pages:[page({ Texts:[{ R:[{ T:"Hit Points" }] }] })] } as any);
			expect(manager.hasAllSnippets("Hit Points")).toBe(true);
		});

		test("hasAllSnippets unescapes %20 in the search snippet", () => {
			// consumers (core sage-e20 parse.ts) pass literal "%20"-encoded snippets against space-separated text.
			const manager = PdfJsonManager.from({ Pages:[page({ Texts:[{ R:[{ T:"Hit Points" }] }] })] } as any);
			expect(manager.hasAllSnippets("Hit%20Points")).toBe(true);
		});

		test("hasAllSnippets requires every snippet and any page", () => {
			const manager = PdfJsonManager.from({ Pages:[
				page({ Texts:[{ R:[{ T:"Alpha" }] }] }),
				page({ Texts:[{ R:[{ T:"Beta" }] }] })
			] } as any);
			expect(manager.hasAllSnippets("Alpha", "Beta")).toBe(true);
			expect(manager.hasAllSnippets("Alpha", "Gamma")).toBe(false);
			expect(PdfJsonManager.from({ Pages:[] }).hasAllSnippets("Alpha")).toBe(false);
		});

	});
});
