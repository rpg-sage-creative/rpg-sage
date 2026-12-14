import { describe, expect, test } from "vitest";
import { isRandomItem } from "../../build/dice/isRandomItem.js";

describe("isRandomItem", () => {

	test("a bracketed comma list is a random item selection", () => {
		expect(isRandomItem("[a, b, c]")).toBe(true);
	});

	test("DESIGN: a prefix flag (count, u/s/gm) is allowed before the list", () => {
		expect(isRandomItem("[2u a, b]")).toBe(true);
	});

	test("DESIGN: a single-item bracket is not a random item (needs a comma)", () => {
		expect(isRandomItem("[a]")).toBe(false);
	});

	test("an unbracketed comma list is not a random item", () => {
		expect(isRandomItem("a, b")).toBe(false);
	});

	test("an empty bracket is not a random item", () => {
		expect(isRandomItem("[]")).toBe(false);
	});

	test("matches case-insensitively for prefix flags", () => {
		expect(isRandomItem("[2S a, b]")).toBe(true);
	});

	test("two items suffice", () => {
		expect(isRandomItem("[heads, tails]")).toBe(true);
	});

});
