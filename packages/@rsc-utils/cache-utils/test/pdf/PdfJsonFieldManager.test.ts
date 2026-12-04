import { describe, expect, test } from "vitest";
import { PdfJsonFieldManager } from "../../build/index.js";

const text = (name: string, value: any) => ({ name, value });
const check = (name: string, checked?: any) => ({ name, checked });

describe("pdf", () => {
	describe("PdfJsonFieldManager", () => {

		test("no input yields an empty manager", () => {
			const manager = new PdfJsonFieldManager(undefined);
			expect(manager.fields).toEqual([]);
			expect(manager.isEmpty).toBe(true);
			expect(manager.length).toBe(0);
			expect(manager.initialLength).toBe(0);
		});

		test("array input is copied, like manager-copy input", () => {
			const fields = [text("A", "1")] as any;
			const manager = new PdfJsonFieldManager(fields);
			// DESIGN: slice() on both paths — the manager owns its array from construction onward.
			expect(manager.fields).not.toBe(fields);
			manager.remove("A");
			expect(fields.length).toBe(1);

			const copy = new PdfJsonFieldManager(manager);
			expect(copy.fields).not.toBe(manager.fields);
		});

		test("PdfJson input collects text and check fields", () => {
			const manager = new PdfJsonFieldManager({ Pages:[{ Fields:[{ id:{ Id:"Name" }, T:{ Name:"alpha" }, V:"Todd" }], Boxsets:[{ boxes:[{ id:{ Id:"Ale_1" }, T:{ Name:"box" }, checked:true }] }], Texts:[] }] } as any);
			expect(manager.getValue("Name")).toBe("Todd");
			expect(manager.getChecked("Ale_1")).toBe(true);
		});

		test("transmuter rewrites fields and find matches the transmuted id", () => {
			const manager = new PdfJsonFieldManager([text("field_1", "x")] as any, f => ({ id:+f.name.replace(/\D/g, ""), ...f }));
			expect(manager.find(1)?.name).toBe("field_1");
			expect(manager.has(1)).toBe(true);
			expect(manager.initialLength).toBe(1);
		});

		test("transmuter receives the pageIndex stamp", () => {
			const json = { Pages:[{ Fields:[{ id:{ Id:"Name" }, T:{ Name:"alpha" }, V:"x" }], Boxsets:[], Texts:[] }] };
			const manager = new PdfJsonFieldManager(json as any, f => ({ ...f }));
			// the constructor map rebuilds { name, value, checked, pageIndex } for every field.
			expect(manager.find("Name")).toEqual({ name:"Name", value:"x", checked:undefined, pageIndex:0 });
		});

		test("without a transmuter, collected fields keep their pageIndex", () => {
			const json = { Pages:[{ Fields:[{ id:{ Id:"Name" }, T:{ Name:"alpha" }, V:"x" }], Boxsets:[], Texts:[] }] };
			expect(new PdfJsonFieldManager(json as any).find("Name")).toEqual({ name:"Name", value:"x", pageIndex:0 });
		});

		test("getValue keeps strings verbatim, nulls blanks and non-strings", () => {
			const manager = new PdfJsonFieldManager([text("Name", " x "), text("Blank", "   "), text("Num", 42)] as any);
			expect(manager.getValue("Name")).toBe(" x ");
			expect(manager.getValue("Blank")).toBeNull();
			expect(manager.getValue("Num")).toBeNull();
			expect(manager.getValue("Num", "def")).toBe("def");
			expect(manager.getValue("Nope")).toBeUndefined();
			expect(manager.getValue("Nope", "def")).toBe("def");
		});

		test("getValue() with no key behaves like a miss", () => {
			expect(new PdfJsonFieldManager(undefined).getValue()).toBeUndefined();
		});

		test("getNumber parses, NaNs, and defaults", () => {
			const manager = new PdfJsonFieldManager([text("N", "42"), text("X", "x")] as any);
			expect(manager.getNumber("N")).toBe(42);
			expect(manager.getNumber("X")).toBeNaN();
			expect(manager.getNumber("Nope")).toBeUndefined();
			expect(manager.getNumber("Nope", 7)).toBe(7);
		});

		test("getChecked is null for non-boolean checked, undefined only when missing", () => {
			const manager = new PdfJsonFieldManager([check("On", true), check("Off", "Off"), check("Unset")] as any);
			expect(manager.getChecked("On")).toBe(true);
			expect(manager.getChecked("Off")).toBeNull();
			// a present field with undefined checked is still a non-boolean: null, not undefined.
			expect(manager.getChecked("Unset")).toBeNull();
			expect(manager.getChecked("Nope")).toBeUndefined();
		});

		test("getArray splits on newlines and QUIRKs on the delimiter itself", () => {
			const manager = new PdfJsonFieldManager([text("L", "a\nb"), text("C", "a,b")] as any);
			expect(manager.getArray("L")).toEqual(["a","b"]);
			expect(manager.getArray("L", ";")).toEqual(["a","b"]);
			// replaceAll("\n", delim) then split(delim): a value already containing the delimiter splits too.
			expect(manager.getArray("C")).toEqual(["a","b"]);
			expect(manager.getArray("Nope")).toBeUndefined();
		});

		test("find and has ignore undefined keys", () => {
			const manager = new PdfJsonFieldManager([text("A", "1")] as any);
			expect(manager.find(undefined)).toBeUndefined();
			expect(manager.has(undefined)).toBe(false);
		});

		test("remove accepts keys and field instances; misses are no-ops", () => {
			const manager = new PdfJsonFieldManager([text("A", "1"), text("B", "2")] as any);
			const field = manager.find("B");
			manager.remove("A");
			manager.remove(field);
			expect(manager.length).toBe(0);
			expect(manager.initialLength).toBe(2);
			manager.remove("Nope");
			expect(manager.length).toBe(0);
		});

		test("from mirrors the constructor", () => {
			const manager = PdfJsonFieldManager.from([text("A", "1")] as any);
			expect(manager).toBeInstanceOf(PdfJsonFieldManager);
			expect(manager.getValue("A")).toBe("1");
		});

	});
});
