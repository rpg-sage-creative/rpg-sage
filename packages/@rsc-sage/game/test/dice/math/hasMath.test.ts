import { describe, expect, test } from "vitest";
import { hasMath } from "../../../build/dice/math/hasMath.js";

describe("hasMath", () => {

	test("detects a simple addition equation", () => {
		expect(hasMath("[1+2]")).toBe(true);
	});

	test("detects a bare arithmetic expression", () => {
		expect(hasMath("1+2")).toBe(true);
	});

	test("plain text has no math", () => {
		expect(hasMath("abc")).toBe(false);
	});

	test("an empty string has no math", () => {
		expect(hasMath("")).toBe(false);
	});

	test("detects multiplication", () => {
		expect(hasMath("2*3")).toBe(true);
	});

});
