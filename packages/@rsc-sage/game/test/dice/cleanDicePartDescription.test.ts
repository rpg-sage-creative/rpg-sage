import { describe, expect, test } from "vitest";
import { cleanDicePartDescription } from "../../build/dice/cleanDicePartDescription.js";

describe("cleanDicePartDescription", () => {

	test("strips a trailing comma and trims", () => {
		expect(cleanDicePartDescription("hi, ")).toBe("hi");
	});

	test("strips a trailing semicolon", () => {
		expect(cleanDicePartDescription("hi;")).toBe("hi");
	});

	test("compresses internal horizontal whitespace", () => {
		expect(cleanDicePartDescription("  a   b ")).toBe("a b");
	});

	test("nil becomes an empty string", () => {
		expect(cleanDicePartDescription(undefined)).toBe("");
	});

	test("a plain description is unchanged", () => {
		expect(cleanDicePartDescription("plain")).toBe("plain");
	});

	test("only a trailing delimiter is removed, not internal ones", () => {
		expect(cleanDicePartDescription("a, b")).toBe("a, b");
	});

	test("vertical whitespace is preserved (horizontalOnly)", () => {
		expect(cleanDicePartDescription("a\nb")).toBe("a\nb");
	});

});
