import { describe, expect, test } from "vitest";
import { randomItems, MAX_ITEMS_COUNT } from "../../build/index.js";

// out-of-contract arguments are cast on purpose: these tests pin down what the runtime guards actually do.
const outOfContract = (value: unknown): number => value as number;

describe("random", () => {
	describe("randomItems", () => {

		const array = [1, 2, "a", "b", {}, new Date(), new Map(), "a"];

		describe("invalid counts return [] (never throws)", () => {

			test(`string count → []`, () => {
				expect(randomItems(array, outOfContract("3"))).toEqual([]);
			});

			test(`boolean count → []`, () => {
				expect(randomItems(array, outOfContract(true))).toEqual([]);
			});

			test(`null count → []`, () => {
				expect(randomItems(array, outOfContract(null))).toEqual([]);
			});

			test(`NaN count → [] (no longer RangeError from new Array(count))`, () => {
				expect(randomItems(array, NaN)).toEqual([]);
			});

			test(`fractional count 2.5 → [] for the same reason`, () => {
				expect(randomItems(array, 2.5)).toEqual([]);
			});

		});

		describe("out-of-range counts return []", () => {

			test(`count -1 → []`, () => {
				expect(randomItems(array, -1)).toEqual([]);
			});

			test(`count 0 → []`, () => {
				expect(randomItems(array, 0)).toEqual([]);
			});

			test(`count above MAX_ITEMS_COUNT → []`, () => {
				expect(randomItems(array, MAX_ITEMS_COUNT + 1)).toEqual([]);
			});

			test(`count Infinity → [] (Infinity > MAX_ITEMS_COUNT)`, () => {
				expect(randomItems(array, Infinity)).toEqual([]);
			});

		});

		describe("empty or missing arrays return []", () => {

			test(`[] → []`, () => {
				expect(randomItems([], 5)).toEqual([]);
			});

			test(`null array → [] (length is read with optional chaining, unlike randomItem)`, () => {
				expect(randomItems(null as unknown as string[], 3)).toEqual([]);
			});

			test(`undefined array → []`, () => {
				expect(randomItems(undefined as unknown as string[], 3)).toEqual([]);
			});

		});

		describe("non-unique selection (default)", () => {

			test(`count=3 returns exactly 3 items, all from the array`, () => {
				for (let i = 0; i < 1000; i++) {
					const items = randomItems(array, 3);
					expect(items.length).toBe(3);
					expect(items.every(item => array.includes(item))).toBe(true);
				}
			});

			test(`MAX_ITEMS_COUNT boundary returns exactly MAX_ITEMS_COUNT items`, () => {
				for (let i = 0; i < 100; i++) {
					expect(randomItems(array, MAX_ITEMS_COUNT).length).toBe(MAX_ITEMS_COUNT);
				}
			});

			test(`duplicates are allowed: count can exceed the array's length`, () => {
				expect(randomItems([7], 4)).toEqual([7, 7, 7, 7]);
			});

			test(`empty options and unique:false behave like the default`, () => {
				expect(randomItems([7], 4, {})).toEqual([7, 7, 7, 7]);
				expect(randomItems([7], 4, { unique: false })).toEqual([7, 7, 7, 7]);
			});

		});

		describe("unique byIndex (options object)", () => {

			test(`length caps at the array's length when count exceeds it`, () => {
				const items = randomItems(array, 10, { unique: "byIndex" });
				expect(items.length).toBe(array.length);
				expect(items.every(item => array.includes(item))).toBe(true);
			});

			test(`quirk: uniqueness is per index — duplicate values can still repeat`, () => {
				for (let i = 0; i < 100; i++) {
					const items = randomItems([5, 5, 9], 3, { unique: "byIndex" });
					expect(items.sort()).toEqual([5, 5, 9]);
				}
			});

		});

		describe("unique byValue", () => {

			test(`the result never contains duplicate values`, () => {
				for (let i = 0; i < 1000; i++) {
					const items = randomItems(array, 4, { unique: "byValue" });
					const deduped = items.filter((o, index, a) => a.indexOf(o) === index);
					expect(deduped).toEqual(items);
				}
			});

			test(`length caps at the number of distinct values`, () => {
				for (let i = 0; i < 100; i++) {
					const items = randomItems(["a", "b", "a"], 3, { unique: "byValue" });
					expect(items.sort()).toEqual(["a", "b"]);
				}
			});

		});

		describe("Set input (converted to an array first)", () => {

			test(`count items are returned, all members of the set`, () => {
				const set = new Set([5, 6, 7]);
				for (let i = 0; i < 200; i++) {
					const items = randomItems(set, 2);
					expect(items.length).toBe(2);
					expect(items.every(item => set.has(item))).toBe(true);
				}
			});

			test(`empty Set returns []`, () => {
				expect(randomItems(new Set<number>(), 3)).toEqual([]);
			});

			test(`byValue on a Set is a no-op dedupe (sets are already unique)`, () => {
				const set = new Set(["a", "b", "c"]);
				for (let i = 0; i < 100; i++) {
					const items = randomItems(set, 3, { unique: "byValue" });
					expect(items.sort()).toEqual(["a", "b", "c"]);
				}
			});

		});

	});
});
