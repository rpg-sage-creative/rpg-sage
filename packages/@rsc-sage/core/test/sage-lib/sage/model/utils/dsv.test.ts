import { describe, expect, test } from "vitest";
import { parseFormattedDsv } from "../../../../../build/sage-lib/sage/model/utils/dsv.js";

describe("parseFormattedDsv", () => {

	test("camelCases multi-word headers and maps trimmed values (tab default)", async () => {
		const results = await parseFormattedDsv("Header One\tSecond Col\nval1\tval2");
		expect(results?.keys).toEqual(["headerOne", "secondCol"]);
		expect(results?.items).toEqual([{ headerOne: "val1", secondCol: "val2" }]);
		expect(results?.delimiter).toBe("\t");
	});

	test("honors a custom delimiter", async () => {
		const results = await parseFormattedDsv("a,b\n1,2", ",");
		expect(results?.items).toEqual([{ a: "1", b: "2" }]);
		expect(results?.delimiter).toBe(",");
	});

	test("nil raw yields undefined", async () => {
		expect(await parseFormattedDsv(undefined)).toBeUndefined();
	});

	test("QUIRK: consecutive whitespace in a header collapses — trim() plus WhitespaceRegExp=/\\s+/ mean no empty segment is ever produced (the #15 throw is unreachable)", async () => {
		const results = await parseFormattedDsv("foo  bar\tv\nx\ty");
		expect(results?.keys).toEqual(["fooBar", "v"]);
		expect(results?.items).toEqual([{ fooBar: "x", v: "y" }]);
	});

});