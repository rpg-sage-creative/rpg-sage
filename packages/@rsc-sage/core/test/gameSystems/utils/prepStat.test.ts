import { describe, expect, test } from "vitest";
import { prepStat } from "../../../build/gameSystems/utils/prepStat.js";

describe("prepStat", () => {

	test("a number is stringified as-is", () => {
		expect(prepStat(5)).toBe("5");
	});

	test("a string is returned as-is", () => {
		expect(prepStat("18")).toBe("18");
	});

	test("undefined defaults to the ?? placeholder", () => {
		expect(prepStat(undefined)).toBe("??");
	});

	test("hasPipes wraps the value in spoiler pipes", () => {
		expect(prepStat(5, true)).toBe("||5||");
	});

	test("QUIRK: hasPipes wraps the ?? placeholder too — '||??||' is pipes around a non-value", () => {
		expect(prepStat(undefined, true)).toBe("||??||");
	});

	test("DESIGN: 0 is a real value, not the placeholder", () => {
		expect(prepStat(0)).toBe("0");
	});

	test("QUIRK: the empty string is not nullish, so it stays empty instead of becoming ??", () => {
		expect(prepStat("")).toBe("");
	});

	test("null is treated as missing and becomes ??", () => {
		expect(prepStat(null as unknown as string)).toBe("??");
	});

});