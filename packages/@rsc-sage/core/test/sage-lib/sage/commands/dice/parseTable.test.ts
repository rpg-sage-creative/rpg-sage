import { describe, expect, test } from "vitest";
import { parseTable } from "../../../../../build/sage-lib/sage/commands/dice/parseTable.js";

describe("parseTable", () => {

	describe("line forms", () => {

		test("number-first lines parse into items with min/max/text", () => {
			expect(parseTable("5 foo\n6 bar")).toEqual({
				min: 5, max: 6, count: 2,
				items: [
					{ min: 5, max: 5, text: "foo" },
					{ min: 6, max: 6, text: "bar" },
				],
			});
		});

		test("TSV lines parse the same way", () => {
			expect(parseTable("5\tfoo\n6\tbar")).toEqual({
				min: 5, max: 6, count: 2,
				items: [
					{ min: 5, max: 5, text: "foo" },
					{ min: 6, max: 6, text: "bar" },
				],
			});
		});

		test("a min-max cell spans its range", () => {
			const table = parseTable("1-2 foo\n3 bar");
			expect(table?.items[0]).toEqual({ min: 1, max: 2, text: "foo" });
			expect(table?.min).toBe(1);
			expect(table?.max).toBe(3);
		});

		test("spaced min-max ('1 - 2') parses like the tight form", () => {
			expect(parseTable("1 - 2 foo\n3 bar")?.items[0]).toEqual({ min: 1, max: 2, text: "foo" });
		});

		test("en-dash ranges are normalized", () => {
			expect(parseTable("1–2 foo\n3 bar")?.items[0]).toEqual({ min: 1, max: 2, text: "foo" });
		});

		test("TSV children cells are collected after the text cell", () => {
			expect(parseTable("5\tfoo\ta\tb\n6\tbar")?.items[0]).toEqual({ min: 5, max: 5, text: "foo", children: ["a", "b"] });
		});

		test("children are capped at 5 cells", () => {
			const table = parseTable("5\tfoo\t1\t2\t3\t4\t5\t6\n6\tbar");
			expect(table?.items[0].children).toEqual(["1", "2", "3", "4", "5"]);
		});

		test("QUIRK: the regex (non-TSV) form has no children — everything after the number becomes the text", () => {
			expect(parseTable("5 foo a b\n6 bar")?.items[0]).toEqual({ min: 5, max: 5, text: "foo a b" });
		});

		test("brackets are unwrapped before parsing", () => {
			expect(parseTable("[5 foo\n6 bar]")).toEqual(parseTable("5 foo\n6 bar"));
		});

		test("QUIRK: a TSV cell with a leading dash parses as the range 0-5 — the empty string before the dash coerces to +'' = 0", () => {
			const table = parseTable("-5\tfoo\n6 bar");
			expect(table?.items[0]).toEqual({ min: 0, max: 5, text: "foo" });
		});

	});

	describe("Nx# prefix", () => {

		test("times and size on the same line as # parse into metadata", () => {
			const table = parseTable("2xs#5 foo\n6 bar");
			expect(table?.times).toBe(2);
			expect(table?.size).toBe("xs");
			expect(table?.count).toBe(2);
		});

		test("# alone on the same line works with no metadata", () => {
			expect(parseTable("#5 foo\n6 bar")?.count).toBe(2);
		});

		test("QUIRK: content on the NEXT line after # breaks parsing — the prefix leaves an empty first line that fails item parsing (the natural '2xs#\\n5 foo' form returns undefined)", () => {
			expect(parseTable("2xs#\n5 foo\n6 bar")).toBeUndefined();
			expect(parseTable("#\n5 foo\n6 bar")).toBeUndefined();
		});

	});

	describe("rejections", () => {

		test("a single line is not a table", () => {
			expect(parseTable("5 foo")).toBeUndefined();
		});

		test("empty and nil input are undefined", () => {
			expect(parseTable("")).toBeUndefined();
			expect(parseTable(undefined)).toBeUndefined();
			expect(parseTable(null)).toBeUndefined();
		});

		test("a gap in coverage rejects the table", () => {
			expect(parseTable("1 foo\n3 bar")).toBeUndefined();
		});

		test("overlapping items reject the table", () => {
			expect(parseTable("1-2 foo\n2 bar")).toBeUndefined();
		});

		test("a line without a leading number rejects the table", () => {
			expect(parseTable("foo\nbar")).toBeUndefined();
		});

		test("a number-only line (no text) rejects the table", () => {
			expect(parseTable("5\n6 bar")).toBeUndefined();
		});

		test("one bad line rejects the whole table", () => {
			expect(parseTable("5 foo\nbad line\n6 bar")).toBeUndefined();
		});

	});

});