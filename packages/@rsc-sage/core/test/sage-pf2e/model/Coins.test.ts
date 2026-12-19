import { describe, expect, test } from "vitest";
import { Coins } from "../../../build/sage-pf2e/model/Coins.js";

// the positional constructor overload requires all five args — default them here
const coins = (pp = 0, gp = 0, sp = 0, cp = 0, neg = false) => new Coins(pp, gp, sp, cp, neg);

describe("Coins", () => {

	describe("parse", () => {

		test("each denomination parses to its field", () => {
			expect(Coins.parse("5gp")).toMatchObject({ gp: 5, spValue: 50 });
			expect(Coins.parse("3sp")).toMatchObject({ sp: 3, spValue: 3 });
			expect(Coins.parse("2cp")).toMatchObject({ cp: 2, spValue: 0.2 });
			expect(Coins.parse("1pp")).toMatchObject({ pp: 1, spValue: 100 });
		});

		test("a bare letter-less number is silver", () => {
			expect(Coins.parse("5")).toMatchObject({ sp: 5, spValue: 5 });
		});

		test("a trailing letter without p is accepted ('5g' = 5gp)", () => {
			expect(Coins.parse("5g")).toMatchObject({ gp: 5 });
		});

		test("decimals split into the lower denominations", () => {
			expect(Coins.parse("1.5sp")).toMatchObject({ sp: 1, cp: 5 });
			expect(Coins.parse("2.25gp")).toMatchObject({ gp: 2, sp: 2, cp: 5 });
		});

		test("commas, spaces, and case are normalized", () => {
			expect(Coins.parse("1,234 gp")).toMatchObject({ gp: 1234 });
			expect(Coins.parse("5 GP 3 SP")).toMatchObject({ gp: 5, sp: 3 });
		});

		test("a zero denomination is skipped", () => {
			expect(Coins.parse("0gp 5sp")).toMatchObject({ gp: 0, sp: 5 });
		});

		test("QUIRK: unparseable input warns and yields an all-zero Coins rather than throwing", () => {
			expect(Coins.parse("abc")).toMatchObject({ pp: 0, gp: 0, sp: 0, cp: 0 });
			expect(Coins.parse("")).toMatchObject({ spValue: 0 });
		});

	});

	describe("construction and derived values", () => {

		test("an empty Coins is all zeros", () => {
			expect(coins()).toMatchObject({ pp: 0, gp: 0, sp: 0, cp: 0, neg: false, spValue: 0 });
		});

		test("the positional constructor sets denominations and computes spValue", () => {
			expect(coins(1, 2, 3, 4).spValue).toBe(123.4); // 100 + 20 + 3 + 0.4
		});

		test("a negative Coins flips spValue and prefixes the string", () => {
			const value = coins(0, 1, 0, 0, true);
			expect(value.spValue).toBe(-10);
			expect(value.toString()).toBe("-1 gp");
		});

		test("spValue rounds copper fractions to one decimal", () => {
			expect(coins(0, 0, 0, 1).spValue).toBe(0.1);
		});

		test("bulk is the floor of total coins over 1000", () => {
			expect(coins(0, 0, 0, 1000).bulk.numberValue).toBe(1);
			expect(coins(0, 0, 0, 999).bulk.numberValue).toBe(0);
		});

	});

	describe("formatting", () => {

		test("toPpString renders every non-zero denomination", () => {
			expect(coins(1, 2, 3, 4).toPpString()).toBe("1 pp, 2 gp, 3 sp, 4 cp");
		});

		test("toGpString folds platinum into gold but leaves silver/copper", () => {
			expect(coins(1, 2, 3, 4).toGpString()).toBe("12 gp, 3 sp, 4 cp");
		});

		test("toSpString folds platinum and gold into silver", () => {
			expect(coins(1, 2, 3, 4).toSpString()).toBe("123 sp, 4 cp");
		});

		test("toCpString folds everything into comma-grouped copper", () => {
			expect(coins(1, 2, 3, 4).toCpString()).toBe("1,234 cp");
		});

		test("an empty Coins formats to an empty string", () => {
			expect(coins().toString()).toBe("");
		});

		test("QUIRK: the static toGpString does NOT convert — it formats gold-first, so 150sp stays '150 sp'", () => {
			expect(Coins.toGpString(150)).toBe("150 sp");
		});

	});

	describe("add", () => {

		test("positive plus positive increases", () => {
			const value = coins(0, 5);
			value.add(coins(0, 3));
			expect(value.spValue).toBe(80);
		});

		test("negative plus negative increases the magnitude", () => {
			const value = coins(0, 5, 0, 0, true);
			value.add(coins(0, 3, 0, 0, true));
			expect(value.spValue).toBe(-80);
			expect(value.neg).toBe(true);
		});

		test("positive plus negative keeps the larger sign", () => {
			const posWins = coins(0, 5);
			posWins.add(coins(0, 3, 0, 0, true));
			expect(posWins.spValue).toBe(20);

			const negWins = coins(0, 3);
			negWins.add(coins(0, 5, 0, 0, true));
			expect(negWins.spValue).toBe(-20);
		});

		test("equal and opposite values zero out", () => {
			const value = coins(0, 5);
			value.add(coins(0, 5, 0, 0, true));
			expect(value.spValue).toBe(0);
			expect(value.toString()).toBe("");
		});

		test("a string argument is parsed first", () => {
			const value = coins(0, 5);
			value.add("3gp");
			expect(value.spValue).toBe(80);
		});

	});

	describe("subtract", () => {

		test("positive minus positive decreases", () => {
			const value = coins(0, 5);
			value.subtract(coins(0, 3));
			expect(value.spValue).toBe(20);
		});

		test("a negative result flips the sign", () => {
			const value = coins(0, 3);
			value.subtract(coins(0, 5));
			expect(value.spValue).toBe(-20);
			expect(value.neg).toBe(true);
		});

		test("negative minus negative moves toward positive", () => {
			const value = coins(0, 5, 0, 0, true);
			value.subtract(coins(0, 3, 0, 0, true));
			expect(value.spValue).toBe(-20);
		});

		test("positive minus negative grows", () => {
			const value = coins(0, 5);
			value.subtract(coins(0, 3, 0, 0, true));
			expect(value.spValue).toBe(80);
		});

		test("equal values zero out", () => {
			const value = coins(0, 5);
			value.subtract(coins(0, 5));
			expect(value.spValue).toBe(0);
		});

		test("QUIRK: borrowing works across denominations (5sp - 1cp = 4sp 9cp) — the sign logic carries a 'seems to be good so far' TODO", () => {
			const value = coins(0, 0, 5);
			value.subtract(coins(0, 0, 0, 1));
			expect(value.toString()).toBe("4 sp, 9 cp");
		});

		test("platinum folds down when subtracting gold", () => {
			const value = coins(1, 2);
			value.subtract(coins(0, 2));
			expect(value.toString()).toBe("1 pp");
		});

	});

	describe("multiply / clone", () => {

		test("multiply repeats the add", () => {
			expect(coins(0, 1).multiply(3)).toMatchObject({ gp: 3 });
		});

		test("multiply by zero yields an empty Coins", () => {
			expect(coins(0, 1).multiply(0).spValue).toBe(0);
		});

		test("QUIRK: multiply by a negative throws 'Not Implemented'", () => {
			expect(() => coins(0, 1).multiply(-1)).toThrow("Not Implemented");
		});

		test("clone copies, and invertSign flips the sign", () => {
			const value = coins(0, 1);
			expect(value.clone()).toMatchObject({ gp: 1, neg: false });
			expect(value.clone(true)).toMatchObject({ gp: 1, neg: true });
		});

	});

	describe("comparison", () => {

		test("equalTo/greaterThan/lessThan compare the signed spValue", () => {
			expect(coins(0, 1).equalTo(coins(0, 1))).toBe(true);
			expect(coins(0, 2).greaterThan(coins(0, 1))).toBe(true);
			expect(coins(0, 1, 0, 0, true).lessThan(coins(0, 1))).toBe(true);
		});

		test("compareTo and the static compare return SortResult", () => {
			expect(coins(0, 2).compareTo(coins(0, 1))).toBe(1);
			expect(Coins.compare("5gp", "3sp")).toBe(1);
		});

		test("sum adds every argument", () => {
			expect(Coins.sum(coins(0, 1), coins(0, 2))).toMatchObject({ gp: 3 });
		});

	});

});