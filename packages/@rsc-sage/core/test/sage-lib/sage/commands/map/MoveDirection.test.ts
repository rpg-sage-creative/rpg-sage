import { describe, expect, test } from "vitest";
import { MoveDirection, MoveDirectionOutputType } from "../../../../../build/sage-lib/sage/commands/map/MoveDirection.js";

describe("MoveDirection", () => {

	describe("construction and getters", () => {

		test("a compass direction resolves arrow/ordinal forms and labels", () => {
			const dir = new MoveDirection("n");
			expect(dir.arrow).toBe("up");
			expect(dir.compass).toBe("n");
			expect(dir.ordinal).toBe("u");
			expect(dir.distance).toBe(1);
			expect(dir.arrowEmoji).toBe(":up:");
			expect(dir.compassEmoji).toBe("[n]");
			expect(dir.compassLabel).toBe("north");
			expect(dir.ordinalLabel).toBe("up");
		});

		test("any of the three forms resolves to the same base", () => {
			for (const form of ["nw", "upleft", "ul"] as const) {
				const dir = new MoveDirection(form);
				expect(dir.arrow).toBe("upleft");
				expect(dir.compass).toBe("nw");
				expect(dir.ordinal).toBe("ul");
			}
		});

		test("direction input is case-insensitive", () => {
			expect(new MoveDirection("NW" as "nw").compass).toBe("nw");
		});

		test("an explicit distance is stored", () => {
			expect(new MoveDirection("nw", 3).distance).toBe(3);
		});

		test("QUIRK: an invalid direction throws TypeError on first getter access — findBase's non-null assertion hides the undefined", () => {
			const dir = new MoveDirection("bogus" as "n");
			expect(() => dir.compass).toThrow(TypeError);
		});

	});

	describe("distance emoji", () => {

		test("distance 1 has no distance emoji", () => {
			expect(new MoveDirection("n").distanceEmoji).toBe("");
		});

		test("single-digit distances map to number emoji", () => {
			expect(new MoveDirection("nw", 3).distanceEmoji).toBe(":three:");
		});

		test("multi-digit distances concatenate per digit", () => {
			expect(new MoveDirection("e", 12).distanceEmoji).toBe(":one::two:");
		});

	});

	describe("toEmoji", () => {

		test("compact form is distance emoji + compass emoji", () => {
			expect(new MoveDirection("nw", 3).toEmoji()).toBe(":three:[nw]");
			expect(new MoveDirection("n").toEmoji()).toBe("[n]");
		});

		test("verbose form repeats the compass emoji per distance", () => {
			expect(new MoveDirection("nw", 3).toEmoji(MoveDirectionOutputType.Verbose)).toBe("[nw] [nw] [nw]");
		});

		test("the static helper compacts then joins with spaces", () => {
			expect(MoveDirection.toEmoji(["n", "n", "s"])).toBe(":two:[n] [s]");
		});

	});

	describe("from", () => {

		test("a string direction defaults to distance 1", () => {
			const dir = MoveDirection.from("s");
			expect(dir.compass).toBe("s");
			expect(dir.distance).toBe(1);
		});

		test("QUIRK: an instance input KEEPS its distance although the doc says 'defaults to 1'", () => {
			expect(MoveDirection.from(new MoveDirection("s", 5)).distance).toBe(5);
		});

		test("an explicit distance overrides the instance's", () => {
			expect(MoveDirection.from(new MoveDirection("s", 5), 2).distance).toBe(2);
		});

	});

	describe("collect", () => {

		test("compass blocks parse and compact into counted directions", () => {
			expect(MoveDirection.collect("[ S S E ] [2N]").map(d => `${d.compass}${d.distance}`)).toEqual(["s2", "e1", "n2"]);
		});

		test("ordinal blocks are collected too ('both' regex)", () => {
			expect(MoveDirection.collect("[ u 2r ]").map(d => `${d.ordinal}${d.distance}`)).toEqual(["u1", "r2"]);
		});

		test("content without blocks yields an empty list", () => {
			expect(MoveDirection.collect("no directions here")).toEqual([]);
		});

		test("distance-prefix and distance-suffix forms both parse ('2N' and 'N2')", () => {
			expect(MoveDirection.collect("[2N]").map(d => d.distance)).toEqual([2]);
			expect(MoveDirection.collect("[N2]").map(d => d.distance)).toEqual([2]);
		});

	});

	describe("replaceAll", () => {

		test("compass blocks become emoji text; ordinals are left alone", () => {
			expect(MoveDirection.replaceAll("go [n] then [2e] and [ u ]")).toBe("go [n] then :two:[e] and [ u ]");
		});

		test("QUIRK: a single-direction block replaces with itself — the compact form of '[n]' IS '[n]', so it looks untouched", () => {
			expect(MoveDirection.replaceAll("go [n]")).toBe("go [n]");
		});

		test("verbose style repeats per distance", () => {
			expect(MoveDirection.replaceAll("[3n]", MoveDirectionOutputType.Verbose)).toBe("[n] [n] [n]");
		});

	});

	describe("compact", () => {

		test("adjacent same-direction entries merge and sum distances", () => {
			expect(MoveDirection.compact(["n", "n", new MoveDirection("s", 2), "n"]).map(d => `${d.compass}${d.distance}`)).toEqual(["n2", "s2", "n1"]);
		});

		test("non-adjacent same directions stay separate", () => {
			expect(MoveDirection.compact(["n", "s", "n"]).map(d => `${d.compass}${d.distance}`)).toEqual(["n1", "s1", "n1"]);
		});

		test("string entries contribute 1 per occurrence when merging", () => {
			expect(MoveDirection.compact(["w", "w", "w"]).map(d => `${d.compass}${d.distance}`)).toEqual(["w3"]);
		});

		test("the input entries are not mutated — merging happens on copies", () => {
			const first = new MoveDirection("n", 2);
			const second = new MoveDirection("n", 3);
			const compacted = MoveDirection.compact([first, second]);
			expect(compacted.map(d => d.distance)).toEqual([5]);
			expect(first.distance).toBe(2);
			expect(second.distance).toBe(3);
		});

	});

	describe("NumberEmoji", () => {

		test("pins the digit emoji table", () => {
			expect(MoveDirection.NumberEmoji).toEqual([":zero:", ":one:", ":two:", ":three:", ":four:", ":five:", ":six:", ":seven:", ":eight:", ":nine:"]);
		});

	});

});