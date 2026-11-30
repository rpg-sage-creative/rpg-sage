import { describe, expect, test } from "vitest";
import { randomItem } from "../../build/index.js";

describe("random", () => {
	describe("randomItem", () => {

		const array = [1, 2, "a", "b", {}, new Date(), new Map()];

		test(`every call returns an element of the array`, () => {
			for (let i = 0; i < 1000; i++) {
				expect(array.includes(randomItem(array)!)).toBe(true);
			}
		});

		test(`single-element arrays always return that element`, () => {
			for (let i = 0; i < 100; i++) {
				expect(randomItem([42])).toBe(42);
			}
		});

		test(`empty array returns undefined`, () => {
			expect(randomItem([])).toBeUndefined();
		});

		test(`null/undefined return undefined (the truthiness guard handles nil input)`, () => {
			expect(randomItem(null as unknown as string[])).toBeUndefined();
			expect(randomItem(undefined as unknown as string[])).toBeUndefined();
		});

		test(`Set input returns a member of the set`, () => {
			const set = new Set([1, 2, "a", "b"]);
			for (let i = 0; i < 400; i++) {
				expect(set.has(randomItem(set)!)).toBe(true);
			}
		});

		test(`empty Set returns undefined (never throws — randomIndex is never called with 0)`, () => {
			expect(randomItem(new Set<string>())).toBeUndefined();
		});

	});
});
