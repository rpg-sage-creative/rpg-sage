import { describe, expect, test } from "vitest";
import { CurrencyPf1e } from "../../../../build/systems/pf1e/currency/CurrencyPf1e.js";

describe("CurrencyPf1e", () => {

	test("declares the four coin denominations with gp as default", () => {
		expect(new CurrencyPf1e().denominationKeys).toEqual([ "cp","sp","gp","pp" ]);
	});

	test("gameSystem is PF1e", () => {
		expect(new CurrencyPf1e().gameSystem).toBe("PF1e");
	});

	test("a fresh currency is empty", () => {
		expect(new CurrencyPf1e().isEmpty).toBe(true);
	});

	test("parses a gold piece amount into the default denomination", () => {
		expect(CurrencyPf1e.parse("5 gp").toValue()).toBe(5);
	});

	test("the core carries the PF1e gameSystem", () => {
		expect(new CurrencyPf1e().toJSON().gameSystem).toBe("PF1e");
	});

});
