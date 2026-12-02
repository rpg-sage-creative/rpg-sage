import { describe, expect, test } from "vitest";
import { stringArrayOrEmpty } from "../build/index.js";

describe("stringArrayOrEmpty", () => {

	test(`splits on "," by default and drops blank segments: stringArrayOrEmpty("a,,b, c ,,") === ["a","b"," c "]`, () => {
		expect(stringArrayOrEmpty("a,,b, c ,,")).toStrictEqual(["a", "b", " c "]);
	});

	test(`non-blank segments keep their inner/edge spaces (mapper is stringOrUndefined, not trim)`, () => {
		expect(stringArrayOrEmpty(" a , b ")).toStrictEqual([" a ", " b "]);
	});

	test(`null returns []`, () => {
		expect(stringArrayOrEmpty(null)).toStrictEqual([]);
	});

	test(`undefined returns []`, () => {
		expect(stringArrayOrEmpty(undefined)).toStrictEqual([]);
	});

	test(`empty string returns [] (its only segment is blank)`, () => {
		expect(stringArrayOrEmpty("")).toStrictEqual([]);
	});

	test(`custom splitter: stringArrayOrEmpty("a.b.c", { splitter:"." }) === ["a","b","c"]`, () => {
		expect(stringArrayOrEmpty("a.b.c", { splitter:"." })).toStrictEqual(["a", "b", "c"]);
	});

	test(`empty options take the fast path and match the defaults: stringArrayOrEmpty("a,,b, c ,,", {}) === ["a","b"," c "]`, () => {
		const value = "a,,b, c ,,";
		expect(stringArrayOrEmpty(value, {})).toStrictEqual(["a", "b", " c "]);
		expect(stringArrayOrEmpty(value, {})).toStrictEqual(stringArrayOrEmpty(value));
	});

	test(`splitter-only options also take the fast path and drop blank segments: stringArrayOrEmpty("a..b", { splitter:"." }) === ["a","b"]`, () => {
		expect(stringArrayOrEmpty("a..b", { splitter:"." })).toStrictEqual(["a", "b"]);
	});

	test(`mapper-only options take the map/filter path: stringArrayOrEmpty(" a ,b ", { mapper }) === ["a","b"]`, () => {
		expect(stringArrayOrEmpty(" a ,b ", { mapper: v => v.trim() || undefined })).toStrictEqual(["a", "b"]);
	});

	test(`filter-only options take the map/filter path; the default mapper still drops blanks: stringArrayOrEmpty("a,,b", { filter }) === ["a","b"]`, () => {
		expect(stringArrayOrEmpty("a,,b", { filter: (v): v is string => v !== undefined })).toStrictEqual(["a", "b"]);
	});

	test(`the fast path and the map/filter path agree on every segment shape`, () => {
		for (const value of ["a,,b, c ,,", " a , b ", ",", "a", "  x  y  ", ""]) {
			expect(stringArrayOrEmpty(value, {})).toStrictEqual(stringArrayOrEmpty(value, { mapper: v => v.trim().length ? v : undefined, filter: (v): v is string => v !== undefined }));
		}
	});

	// why is this a quirk?
	test(`identity mapper with a keeps-everything filter retains blank segments (quirk of overriding both defaults)`, () => {
		expect(stringArrayOrEmpty("a,,b", { mapper:v=>v, filter:(v): v is string => v !== undefined })).toStrictEqual(["a", "", "b"]);
	});

	test(`works as a map callback; the index and array args are ignored`, () => {
		expect(["a,b", "c"].map(stringArrayOrEmpty)).toStrictEqual([["a", "b"], ["c"]]);
	});

	test(`works as a forEach callback without throwing`, () => {
		expect(() => ["a,b"].forEach(stringArrayOrEmpty)).not.toThrow();
	});

});
