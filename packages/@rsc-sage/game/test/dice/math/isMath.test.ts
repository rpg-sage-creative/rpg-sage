import { describe, expect, test } from "vitest";
import { isMath } from "../../../build/dice/math/isMath.js";

describe("isMath", () => {

	test("a bracketed equation that reduces to a number is math", () => {
		expect(isMath("[1+2]")).toBe(true);
	});

	test("DESIGN: braces are optional — a bare equation also qualifies", () => {
		expect(isMath("1+2")).toBe(true);
	});

	test("plain text is not math", () => {
		expect(isMath("abc")).toBe(false);
	});

	test("an equation that does not reduce to a number is rejected", () => {
		expect(isMath("[1+]")).toBe(false);
	});

	test("a single number is not math (no operator)", () => {
		expect(isMath("[5]")).toBe(false);
	});

	test("multiplication reduces to a number", () => {
		expect(isMath("[2*3]")).toBe(true);
	});

});
