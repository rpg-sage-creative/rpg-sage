import { describe, expect, test } from "vitest";
import { createTestRegExp } from "../../build/utils/createTestRegExp.js";

const groups = (value: string, aliases: string[]) => value.match(createTestRegExp(aliases))?.groups;

describe("createTestRegExp", () => {

	test("compiles case-insensitive with named testAlias/testValue groups", () => {
		const re = createTestRegExp(["AC"]);
		// regex library always appends v (unicodeSets)
		expect(re.flags).toBe("iv");
		expect(re.source).toContain("(?<testAlias>");
		expect(re.source).toContain("(?<testValue>");
	});

	test("matches an alias followed by a plain integer", () => {
		expect(groups("vs ac 5", ["vs ac"])).toMatchObject({ testAlias:"vs ac", testValue:"5" });
	});

	test("spaces inside an alias become optional whitespace in the pattern", () => {
		expect(groups("vsac-3", ["vs ac"])).toMatchObject({ testAlias:"vsac", testValue:"-3" });
	});

	test("alias whitespace also spans newlines", () => {
		expect(groups("vs\nac 5", ["vs ac"])).toMatchObject({ testAlias:"vs\nac" });
	});

	test("DESIGN: an alias preceded by a letter is skipped at that position", () => {
		// (?<![a-z]) suppresses the "vs ac" hit inside "AVS AC", so only the trailing "AC" matches
		expect(groups("AVS AC 5", ["vs ac", "AC"])).toMatchObject({ testAlias:"AC" });
	});

	test("matches a piped value", () => {
		expect(groups("AC ||7||", ["AC"])).toMatchObject({ testAlias:"AC", testValue:"||7||" });
	});

	test("matches a parenthesized plain value", () => {
		expect(groups("vs ac ( 5 )", ["vs ac"])).toMatchObject({ testValue:"( 5 )" });
	});

	test("matches a parenthesized piped value", () => {
		expect(groups("vs ac (||5||)", ["vs ac"])).toMatchObject({ testValue:"(||5||)" });
	});

	test("accepts an explicit plus sign", () => {
		expect(groups("vs ac +7", ["vs ac"])).toMatchObject({ testValue:"+7" });
	});

	test("requires a value after the alias", () => {
		expect(groups("vs ac", ["vs ac"])).toBeUndefined();
	});

	test("matches case-insensitively", () => {
		expect(groups("VS AC 5", ["vs ac"])).toMatchObject({ testAlias:"VS AC" });
	});

	test("aliases are regex-escaped", () => {
		expect(groups("a.b 5", ["a.b"])).toMatchObject({ testAlias:"a.b" });
		expect(groups("axb 5", ["a.b"])).toBeUndefined();
	});

	test("first matching alias wins among alternatives", () => {
		expect(groups("AC 5 vs ac 9", ["vs ac", "AC"])).toMatchObject({ testAlias:"AC" });
	});

	test("throws when given no aliases", () => {
		expect(() => createTestRegExp([])).toThrow(/one or more aliases/);
	});

	test("throws when an alias is blank", () => {
		expect(() => createTestRegExp(["", "AC"])).toThrow(/non-blank with no leading\/trailing spaces/);
		expect(() => createTestRegExp(["  "])).toThrow(/non-blank with no leading\/trailing spaces/);
	});

	test("throws when an alias has leading or trailing spaces", () => {
		expect(() => createTestRegExp([" ac"])).toThrow(/non-blank with no leading\/trailing spaces/);
		expect(() => createTestRegExp(["ac "])).toThrow(/non-blank with no leading\/trailing spaces/);
	});

	test("cache keys distinguish comma-containing aliases", () => {
		expect(createTestRegExp(["a,b"])).not.toBe(createTestRegExp(["a","b"]));
		expect(groups("1 a,b 5", ["a,b"])).toMatchObject({ testAlias:"a,b" });
		expect(groups("1 b 5", ["a","b"])).toMatchObject({ testAlias:"b" });
	});

	test("DESIGN: aliases are matched longest-first regardless of input order", () => {
		expect(groups("ac 5 3", ["ac","ac 5"])).toMatchObject({ testAlias:"ac 5", testValue:"3" });
		expect(groups("ac 5 3", ["ac 5","ac"])).toMatchObject({ testAlias:"ac 5", testValue:"3" });
		expect(groups("ac 7", ["ac","ac 5"])).toMatchObject({ testAlias:"ac", testValue:"7" });
	});

	test("DESIGN: case variants are lowercased and deduplicated into one shared regex", () => {
		expect(createTestRegExp(["ac","AC"])).toBe(createTestRegExp(["AC","ac"]));
		expect(groups("AC 5", ["ac","AC"])).toMatchObject({ testAlias:"AC", testValue:"5" });
	});

});
