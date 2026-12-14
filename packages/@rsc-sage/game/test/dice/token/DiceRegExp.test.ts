import { describe, expect, test } from "vitest";
import { DiceRegExp } from "../../../build/dice/token/DiceRegExp.js";

describe("DiceRegExp", () => {

	test("captures sign, fixed values, die count and die size together", () => {
		const groups = DiceRegExp.exec("-(3,4)2d6")?.groups;
		expect(groups?.sign).toBe("-");
		expect(groups?.fixedValues).toBe("3,4");
		expect(groups?.dieCount).toBe("2");
		expect(groups?.dieSize).toBe("6");
	});

	test("a bare dN leaves dieCount undefined", () => {
		const groups = DiceRegExp.exec("d20")?.groups;
		expect(groups?.dieCount).toBeUndefined();
		expect(groups?.dieSize).toBe("20");
	});

	test("an optional leading sign is captured", () => {
		expect(DiceRegExp.exec("+1d8")?.groups?.sign).toBe("+");
	});

	test("multiplication and division signs are captured", () => {
		expect(DiceRegExp.exec("*2d6")?.groups?.sign).toBe("*");
		expect(DiceRegExp.exec("/2d6")?.groups?.sign).toBe("/");
	});

	test("a plain die has no sign or fixed values", () => {
		const groups = DiceRegExp.exec("4d10")?.groups;
		expect(groups?.sign).toBeUndefined();
		expect(groups?.fixedValues).toBeUndefined();
		expect(groups?.dieCount).toBe("4");
	});

	test("matches case-insensitively", () => {
		expect(DiceRegExp.test("1D6")).toBe(true);
	});

	test("a single fixed value is captured", () => {
		expect(DiceRegExp.exec("(5)1d6")?.groups?.fixedValues).toBe("5");
	});

	test("does not match a non-die token", () => {
		expect(DiceRegExp.test("abc")).toBe(false);
	});

});
