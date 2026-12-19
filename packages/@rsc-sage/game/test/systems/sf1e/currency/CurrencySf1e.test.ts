import { describe, expect, test } from "vitest";
import { CurrencySF1e } from "../../../../build/systems/sf1e/currency/CurrencySf1e.js";

describe("CurrencySF1e", () => {

	test("declares credits and upbs denominations", () => {
		expect(new CurrencySF1e().denominationKeys).toEqual([ "credits","upbs" ]);
	});

	test("gameSystem is SF1e", () => {
		expect(new CurrencySF1e().gameSystem).toBe("SF1e");
	});

	test("a fresh currency is empty", () => {
		expect(new CurrencySF1e().isEmpty).toBe(true);
	});

	test("both denominations share the default value of one", () => {
		const c = CurrencySF1e.parse("3 credits");
		expect(c.toValue()).toBe(3);
	});

	test("the core carries the SF1e gameSystem", () => {
		expect(new CurrencySF1e().toJSON().gameSystem).toBe("SF1e");
	});

});
