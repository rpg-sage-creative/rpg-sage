import { describe, expect, test } from "vitest";
import { BulkP20 } from "../../../build/systems/p20/BulkP20.js";

describe("BulkP20", () => {

	describe("parsing", () => {

		test("a whole number yields that much Bulk", () => {
			const bulk = new BulkP20("5");
			expect(bulk.wholeBulk).toBe(5);
			expect(String(bulk)).toBe("5 Bulk");
		});

		test("a trailing L marks light bulk", () => {
			const bulk = new BulkP20("3L");
			expect(bulk.lightBulk).toBe(3);
			expect(String(bulk)).toBe("3L");
		});

		test("a bare L is one light bulk", () => {
			const bulk = new BulkP20("L");
			expect(bulk.isLight).toBe(true);
			expect(String(bulk)).toBe("L");
		});

		test("spaces around the L are tolerated", () => {
			expect(new BulkP20("2 L").lightBulk).toBe(2);
		});

		test("dash, em-dash and zero are negligible", () => {
			for (const value of [ "-", "—", 0 ]) {
				const bulk = new BulkP20(value);
				expect(bulk.isNegligible).toBe(true);
				expect(String(bulk)).toBe("—");
			}
		});

		test("undefined is negligible", () => {
			expect(new BulkP20(undefined).isNegligible).toBe(true);
		});

		test("numberValue combines whole and one tenth of light", () => {
			expect(new BulkP20("5").numberValue).toBe(5);
		});

		test("QUIRK: light-only numberValue carries float error", () => {
			expect(new BulkP20("3L").numberValue).toBeCloseTo(0.3, 5);
			expect(new BulkP20("3L").numberValue).not.toBe(0.3); // 3 * 0.1
		});

		test("combined whole and light render as a comma list", () => {
			const bulk = new BulkP20(3);
			bulk.add(new BulkP20("L"));
			expect(String(bulk)).toBe("3 Bulk, 1 light");
		});

	});

	describe("isInvalid", () => {

		test("junk input is flagged invalid but still parses as negligible", () => {
			expect(new BulkP20("abc").isInvalid).toBe(true);
			expect(new BulkP20("").isInvalid).toBe(true);
			expect(new BulkP20("abc").isNegligible).toBe(true);
		});

		test("lowercase L forms are valid", () => {
			expect(new BulkP20("l").isInvalid).toBe(false);
			expect(new BulkP20("l").lightBulk).toBe(1);
			expect(new BulkP20("2l").isInvalid).toBe(false);
			expect(new BulkP20("2l").lightBulk).toBe(2);
		});

		test("negative and non-integer numbers are flagged invalid", () => {
			expect(new BulkP20(-3).isInvalid).toBe(true);
			expect(new BulkP20(2.5).isInvalid).toBe(true);
		});

		test("QUIRK: the string zero is invalid while the number zero is negligible", () => {
			expect(new BulkP20("0").isInvalid).toBe(true);
			expect(BulkP20.isValidBulk(0)).toBe(true);
		});

		test("leading zeros are flagged invalid", () => {
			expect(new BulkP20("05").isInvalid).toBe(true);
			expect(new BulkP20("0L").isInvalid).toBe(true);
		});

		test("valid input is not flagged invalid", () => {
			expect(new BulkP20("L").isInvalid).toBe(false);
			expect(new BulkP20("3L").isInvalid).toBe(false);
			expect(new BulkP20("2 L").isInvalid).toBe(false);
			expect(new BulkP20(5).isInvalid).toBe(false);
			expect(new BulkP20(0.1).isInvalid).toBe(false);
			expect(new BulkP20("-").isInvalid).toBe(false);
			expect(new BulkP20(0).isInvalid).toBe(false);
		});

		test("undefined and no-arg are valid (negligible), not invalid", () => {
			expect(new BulkP20(undefined).isInvalid).toBe(false);
			expect(new BulkP20().isInvalid).toBe(false);
		});

	});

	describe("add", () => {

		test("adds multiple bulks' whole and light totals", () => {
			const bulk = new BulkP20(2);
			bulk.add(new BulkP20("L"), new BulkP20(1));
			expect([ bulk.wholeBulk, bulk.lightBulk ]).toEqual([ 3, 1 ]);
		});

		test("a bulk plus a count scales the added bulk", () => {
			const bulk = new BulkP20(1);
			bulk.add(new BulkP20("L"), 3);
			expect([ bulk.wholeBulk, bulk.lightBulk ]).toEqual([ 1, 3 ]);
		});

		test("non-bulk arguments are ignored", () => {
			const bulk = new BulkP20(1);
			bulk.add(null as any, undefined as any);
			expect(bulk.wholeBulk).toBe(1);
		});

	});

	describe("multiply and clone", () => {

		test("multiply sums the bulk count times into a new instance", () => {
			const result = new BulkP20(2).multiply(3);
			expect(result.wholeBulk).toBe(6);
			expect(String(result)).toBe("6 Bulk");
		});

		test("clone is multiply by one", () => {
			const clone = new BulkP20("L").clone();
			expect(clone.lightBulk).toBe(1);
			expect(String(clone)).toBe("L");
		});

		test("multiply returns a distinct instance", () => {
			const bulk = new BulkP20(1);
			expect(bulk.multiply(1)).not.toBe(bulk);
		});

		test("multiply by zero yields a negligible bulk", () => {
			expect(new BulkP20(5).multiply(0).isNegligible).toBe(true);
		});

		test("multiply by a negative count yields a negligible bulk (regression: infinite loop)", () => {
			expect(new BulkP20(5).multiply(-1).isNegligible).toBe(true);
		});

	});

	describe("statics", () => {

		test("from sums only the BulkP20 arguments", () => {
			const bulk = BulkP20.from(new BulkP20(1), new BulkP20("L"), null as any);
			expect([ bulk.wholeBulk, bulk.lightBulk ]).toEqual([ 1, 1 ]);
		});

		test("isBulk narrows BulkP20 instances", () => {
			expect(BulkP20.isBulk(new BulkP20(1))).toBe(true);
			expect(BulkP20.isBulk("5")).toBe(false);
		});

		test("isLight accepts the L string, lowercase l and 0.1", () => {
			expect(BulkP20.isLight("L")).toBe(true);
			expect(BulkP20.isLight("l")).toBe(true);
			expect(BulkP20.isLight(0.1)).toBe(true);
		});

		test("isNegligible accepts dash, em-dash and zero", () => {
			expect(BulkP20.isNegligible("-")).toBe(true);
			expect(BulkP20.isNegligible("—")).toBe(true);
			expect(BulkP20.isNegligible(0)).toBe(true);
		});

		test("isValidBulk accepts light, negligible and whole forms", () => {
			expect(BulkP20.isValidBulk(5)).toBe(true);
			expect(BulkP20.isValidBulk("L")).toBe(true);
			expect(BulkP20.isValidBulk("-")).toBe(true);
		});

		test("isValidBulk rejects junk, negatives and fractions", () => {
			expect(BulkP20.isValidBulk("x")).toBe(false);
			expect(BulkP20.isValidBulk(-3)).toBe(false);
			expect(BulkP20.isValidBulk(2.5)).toBe(false);
		});

		test("toLightBulk extracts the count before an L", () => {
			expect(BulkP20.toLightBulk("3L")).toBe(3);
			expect(BulkP20.toLightBulk("3l")).toBe(3); // lowercase tolerated
			expect(BulkP20.toLightBulk("L")).toBe(1); // isLight short-circuit
			expect(BulkP20.toLightBulk("5")).toBe(0); // no L -> no match
		});

		test("toWholeBulk coerces numbers, clamps negatives and zeroes negligible/light", () => {
			expect(BulkP20.toWholeBulk(5)).toBe(5);
			expect(BulkP20.toWholeBulk(-3)).toBe(0); // Math.max clamp
			expect(BulkP20.toWholeBulk("L")).toBe(0);
			expect(BulkP20.toWholeBulk("-")).toBe(0);
		});

		test("toString renders negligible, light and whole forms", () => {
			expect(BulkP20.toString("—")).toBe("—");
			expect(BulkP20.toString("L")).toBe("L");
			expect(BulkP20.toString("3L")).toBe("3L");
			expect(BulkP20.toString(5)).toBe("5");
		});

	});

});
