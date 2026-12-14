import { describe, expect, test } from "vitest";
import { processMath } from "../../../build/dice/math/processMath.js";

describe("processMath", () => {

	test("reduces a bracketed addition to its value inside the braces", () => {
		expect(processMath("[1+2]")).toBe("[3]");
	});

	test("leaves text without math untouched", () => {
		expect(processMath("abc")).toBe("abc");
	});

	test("reduces a bare addition", () => {
		expect(processMath("1+2")).toBe("3");
	});

	test("reduces multiplication", () => {
		expect(processMath("[2*3]")).toBe("[6]");
	});

	test("an empty string stays empty", () => {
		expect(processMath("")).toBe("");
	});

	test("leaves a lone number unchanged", () => {
		expect(processMath("[5]")).toBe("[5]");
	});

	test("multiplies adjacent parenthesized groups", () => {
		expect(processMath("(1+2)(3+4)")).toBe("21");
	});

	test("multiplies a number against two adjacent groups", () => {
		expect(processMath("2(1+2)(3+4)")).toBe("42");
	});

	test("multiplies a function result against an adjacent group", () => {
		expect(processMath("max(1,2)(3+4)")).toBe("14");
	});

	test("multiplies three adjacent groups", () => {
		expect(processMath("(1+2)(3+4)(5+6)")).toBe("231");
	});

	test("multiplies a group against an adjacent digit-led group", () => {
		expect(processMath("(1+2)2(3+4)")).toBe("42");
	});

	test("multiplies adjacent function calls", () => {
		expect(processMath("max(1,2)min(3,4)")).toBe("6");
	});

	test("keeps subtraction between adjacent groups", () => {
		expect(processMath("(1+2)-(3)")).toBe("0");
	});

	test("keeps explicit multiplication between adjacent groups", () => {
		expect(processMath("(1+2)*(3+4)")).toBe("21");
	});

});
