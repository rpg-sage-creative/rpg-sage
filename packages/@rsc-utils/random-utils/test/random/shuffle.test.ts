import { describe, expect, test } from "vitest";
import { shuffle } from "../../build/index.js";

describe("random", () => {
	describe("shuffle", () => {

		test(`empty array returns a new empty array (never the same reference)`, () => {
			const source: number[] = [];
			const shuffled = shuffle(source);
			expect(shuffled).toEqual([]);
			expect(shuffled).not.toBe(source);
		});

		test(`single item is returned unshuffled as a copy`, () => {
			const source = [1];
			const shuffled = shuffle(source);
			expect(shuffled).toEqual([1]);
			expect(shuffled).not.toBe(source);
		});

		test(`the multiset of values is preserved and the input array is never mutated`, () => {
			const source = [1, 2, "a", "b", {}, new Date(), new Map(), "a"];
			for (let i = 0; i < 300; i++) {
				const shuffled = shuffle(source);
				expect(shuffled.length).toBe(source.length);
				shuffled.forEach(item => {
					const inShuffled = shuffled.filter(o => o === item).length;
					const inSource = source.filter(o => o === item).length;
					expect(inShuffled).toBe(inSource);
				});
			}
			expect(source).toEqual([1, 2, "a", "b", {}, expect.any(Date), expect.any(Map), "a"]);
		});

		test(`quirk: for n >= 2 the result is never the identity permutation (the do-while retries) — shuffle([1, 2]) always yields [2, 1], so the distribution is biased`, () => {
			for (let i = 0; i < 200; i++) {
				expect(shuffle([1, 2])).toEqual([2, 1]);
			}
		});

		test(`at least one position differs from the input order for distinct values`, () => {
			const source = [1, 2, 3, 4, 5];
			for (let i = 0; i < 300; i++) {
				const shuffled = shuffle(source);
				expect(shuffled.some((value, index) => value !== source[index])).toBe(true);
			}
		});

		test(`equal values are shuffled by index (not by value) and terminate`, () => {
			expect(shuffle(["a", "a"])).toEqual(["a", "a"]);
		});

	});
});
