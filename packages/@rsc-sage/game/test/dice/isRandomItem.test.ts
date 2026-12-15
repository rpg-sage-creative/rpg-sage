import { describe, expect, test } from "vitest";
import { isRandomItem, RandomItemRegExp } from "../../build/dice/isRandomItem.js";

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

	test("DESIGN: documented prefix syntax with the # delimiter is detected", () => {
		expect(isRandomItem("[2#a, b]")).toBe(true);
		expect(isRandomItem("[gm#a, b]")).toBe(true);
		expect(isRandomItem("[2u#a, b]")).toBe(true);
	});

	test("DESIGN: the verbose flag and spaces inside the prefix are detected", () => {
		expect(isRandomItem("[2v#a, b]")).toBe(true);
		expect(isRandomItem("[2 u#a, b]")).toBe(true);
	});

	test("DESIGN: the exported regex carries number/prefix/content groups for rollRandomItem", () => {
		expect(RandomItemRegExp.exec("[2u#a, b]")?.groups).toMatchObject({ number:"2", prefix:"u", content:"a, b" });
		expect(RandomItemRegExp.exec("[gm#a,b]")?.groups).toMatchObject({ number:"", prefix:"gm", content:"a,b" });
	});

	test("DESIGN: a double-bracketed list matches its inner span with clean content", () => {
		expect(isRandomItem("[[a,b]]")).toBe(true);
		expect(RandomItemRegExp.exec("[[a,b]]")?.groups).toMatchObject({ content:"a,b" });
		expect(RandomItemRegExp.exec("[[2u#a,b,c]]")?.groups).toMatchObject({ number:"2", prefix:"u", content:"a,b,c" });
	});

});
