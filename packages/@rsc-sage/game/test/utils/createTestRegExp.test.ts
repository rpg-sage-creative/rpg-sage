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

});
