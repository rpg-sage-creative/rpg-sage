import { describe, expect, test } from "vitest";
import { StringSet } from "../../build/index.js";

describe("set", () => {
	describe("StringSet", () => {

		test(`values() keeps the first-inserted casing and insertion order`, () => {
			expect([...new StringSet(["Alpha", "beta"]).values()]).toStrictEqual(["Alpha", "beta"]);
		});

		test(`keys() yields lowercased keys`, () => {
			expect([...new StringSet(["Alpha", "beta"]).keys()]).toStrictEqual(["alpha", "beta"]);
		});

		test(`entries() pairs each lowercase key with its original-cased value`, () => {
			expect([...new StringSet(["Alpha", "beta"]).entries()]).toStrictEqual([["alpha","Alpha"], ["beta","beta"]]);
		});

		test(`add dedupes case-insensitively and returns this: adding "ALPHA" to {"Alpha","beta"} keeps size 2`, () => {
			const set = new StringSet(["Alpha", "beta"]);
			expect(set.add("ALPHA")).toBe(set);
			expect(set.size).toBe(2);
		});

		test(`add throws TypeError for non-strings (TYPING GAP: cast dodges the string-only signature to reach the runtime guard)`, () => {
			const set = new StringSet();
			expect(() => set.add(5 as unknown as string)).toThrow(TypeError);
			expect(() => set.add(5 as unknown as string)).toThrow(/string expected/);
		});

		test(`has is case-insensitive`, () => {
			const set = new StringSet(["ALPHA"]);
			expect([set.has("alpha"), set.has("Alpha")]).toStrictEqual([true, true]);
		});

		test(`delete is case-insensitive and reports whether the value existed`, () => {
			const set = new StringSet(["Del"]);
			expect(set.delete("DEL")).toBe(true);
			expect(set.size).toBe(0);
			expect(set.delete("DEL")).toBe(false);
		});

		test(`clear empties the set`, () => {
			const set = new StringSet(["a", "b"]);
			set.clear();
			expect([set.size, [...set.values()]]).toStrictEqual([0, []]);
		});

		test(`union keeps this first and preserves each value's first-seen casing: {"Ab"} ∪ Set{"CD"}`, () => {
			const union = new StringSet(["Ab"]).union(new Set(["CD"]));
			expect([...union.values()]).toStrictEqual(["Ab", "CD"]);
		});

		test(`intersection is symmetric and case-insensitive`, () => {
			const a = new StringSet(["Alpha", "beta"]), b = new StringSet(["ALPHA", "gamma"]);
			expect([...a.intersection(b).values()]).toStrictEqual(["Alpha"]);
			expect([...b.intersection(a).values()]).toStrictEqual(["ALPHA"]);
		});

		test(`symmetricDifference returns values unique to each side: {"Alpha","beta"} △ {"ALPHA","gamma"}`, () => {
			const a = new StringSet(["Alpha", "beta"]), b = new StringSet(["ALPHA", "gamma"]);
			expect([...a.symmetricDifference(b).values()]).toStrictEqual(["beta", "gamma"]);
		});

		test(`difference removes other's values when this is not larger: {"Alpha","beta"} \\ {"ALPHA","gamma"}`, () => {
			const a = new StringSet(["Alpha", "beta"]), b = new StringSet(["ALPHA", "gamma"]);
			expect([...a.difference(b).values()]).toStrictEqual(["beta"]);
		});

		test(`difference keeps this's values when this is strictly larger: {"x","y","z"} \\ {"p"} returns ["x","y","z"]`, () => {
			const big = new StringSet(["x", "y", "z"]), small = new StringSet(["p"]);
			expect([...big.difference(small).values()]).toStrictEqual(["x", "y", "z"]);
		});

		test(`difference is case-insensitive when this is strictly larger: {"Alpha","beta","gamma"} \\ {"ALPHA"}`, () => {
			const big = new StringSet(["Alpha", "beta", "gamma"]), small = new StringSet(["ALPHA"]);
			expect([...big.difference(small).values()]).toStrictEqual(["beta", "gamma"]);
		});

		test(`difference against an empty set returns this whole set with first-seen casing: {"a","B"} \\ {}`, () => {
			expect([...new StringSet(["a", "B"]).difference(new Set()).values()]).toStrictEqual(["a", "B"]);
		});

		test(`isSubsetOf works against a plain Set case-insensitively`, () => {
			expect(new StringSet(["A"]).isSubsetOf(new Set(["a", "b"]))).toBe(true);
		});

		test(`isSupersetOf works against a StringSet: {"A","B"} ⊇ {"a","b","A"}`, () => {
			expect(new StringSet(["A", "B"]).isSupersetOf(new StringSet(["a", "b", "A"]))).toBe(true);
		});

		test(`isSupersetOf dedupes a plain Set before its size guard, so {"A","B"} ⊇ Set{"a","b","A"}`, () => {
			expect(new StringSet(["A", "B"]).isSupersetOf(new Set(["a", "b", "A"]))).toBe(true);
		});

		test(`isDisjointFrom compares case-insensitively both ways`, () => {
			expect(new StringSet(["A"]).isDisjointFrom(new Set(["b"]))).toBe(true);
			expect(new StringSet(["A"]).isDisjointFrom(new Set(["a"]))).toBe(false);
		});

		test(`StringSet.from builds from any SetLike (a plain Set here)`, () => {
			expect([...StringSet.from(new Set(["q"])).values()]).toStrictEqual(["q"]);
		});

		test(`Symbol.toStringTag makes Object.prototype.toString report "[object StringSet]"`, () => {
			expect(Object.prototype.toString.call(new StringSet())).toBe("[object StringSet]");
		});

		test(`iterating the set yields values, so spread works`, () => {
			expect([...new StringSet(["One", "Two"])]).toStrictEqual(["One", "Two"]);
		});

		test(`forEach passes (value, lowercasedKey, set) — note the second arg is the lowercase key`, () => {
			const seen: [string, string, string][] = [];
			new StringSet(["One", "Two"]).forEach((v, k, s) => seen.push([v, k, Object.prototype.toString.call(s)]));
			expect(seen).toStrictEqual([["One","one","[object StringSet]"], ["Two","two","[object StringSet]"]]);
		});

	});
});
