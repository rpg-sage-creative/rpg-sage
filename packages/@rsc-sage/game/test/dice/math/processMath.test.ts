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

});
