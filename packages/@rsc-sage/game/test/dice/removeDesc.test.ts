import { describe, expect, test } from "vitest";
import { removeDesc } from "../../build/dice/removeDesc.js";

describe("removeDesc", () => {

	test("removes the first standalone occurrence of the description", () => {
		expect(removeDesc("roll 5 d20", "d20")).toBe("roll 5 ");
	});

	test("DESIGN: does not break HTML tokens (the b inside <b> survives)", () => {
		expect(removeDesc("<b>8</b> b", "b")).toBe("<b>8</b> ");
	});

	test("DESIGN: does not break dice-result tokens", () => {
		expect(removeDesc("[15]1d20 x", "x")).toBe("[15]1d20 ");
	});

	test("leaves the string intact when desc is absent", () => {
		expect(removeDesc("abc", "z")).toBe("abc");
	});

	test("removes only the first occurrence", () => {
		expect(removeDesc("x x", "x")).toBe(" x");
	});

	test("an empty description is unchanged", () => {
		expect(removeDesc("", "x")).toBe("");
	});

});
