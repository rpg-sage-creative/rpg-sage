import { describe, expect, test } from "vitest";
import { BULLET, ELLIPSIS, HORIZONTAL_TAB, NONBREAKING_SPACE, ZERO_WIDTH_SPACE } from "../build/index.js";

describe("consts", () => {

	test(`BULLET is U+2022`, () => {
		expect(BULLET).toBe("\u2022");
	});

	test(`ELLIPSIS is U+2026 HORIZONTAL ELLIPSIS`, () => {
		expect(ELLIPSIS).toBe("…");
		expect(ELLIPSIS).toBe("\u2026");
		expect(ELLIPSIS.codePointAt(0)).toBe(8230);
	});

	test(`HORIZONTAL_TAB is space + NBSP + space + NBSP (U+00A0 pairs)`, () => {
		expect(HORIZONTAL_TAB).toBe(" \u00A0 \u00A0");
		expect([...HORIZONTAL_TAB].map(c => c.codePointAt(0))).toStrictEqual([32, 160, 32, 160]);
	});

	test(`NONBREAKING_SPACE is U+00A0`, () => {
		expect(NONBREAKING_SPACE).toBe("\u00A0");
	});

	test(`ZERO_WIDTH_SPACE is U+200B`, () => {
		expect(ZERO_WIDTH_SPACE).toBe("\u200b");
	});

});
