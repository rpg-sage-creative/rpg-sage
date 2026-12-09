import { describe, expect, test } from "vitest";
import { Currency, type CurrencyData } from "../../build/currency/Currency.js";
import { CurrencyDnD5e } from "../../build/systems/dnd5e/currency/CurrencyDnD5e.js";
import { CurrencyPf2e } from "../../build/systems/p20/pf2e/currency/CurrencyPf2e.js";

// A fake currency with an explicit 1:4 rate to PF2e (1 green rupee == 4 gold pieces). Zelda declares
// only this outgoing rate, so the PF2e -> Zelda direction is inferred by inverting it.
// Denomination ladders: Zelda gr=1, br=5, rr=20; PF2e cp=1/10, sp=1, gp=10, pp=100.
const CurrencyZelda = Currency.createCurrency("Zelda" as any, {
	denominations: [
		{ name:"Green Rupee", plural:"Green Rupees", denom:"gr", value:1 },
		{ name:"Blue Rupee", plural:"Blue Rupees", denom:"br", value:5 },
		{ name:"Red Rupee", plural:"Red Rupees", denom:"rr", value:20 },
	],
	exchangeRates: [
		{ from:{ system:"Zelda" as any, denom:"gr", value:1 }, to:{ system:"PF2e", denom:"gp", value:4 } },
	],
} satisfies CurrencyData) as any;

describe("convertCurrency equivalence", () => {

	test("explicit: 1 gr == 4 gp (the declared rate)", () => {
		expect(CurrencyPf2e.from(CurrencyZelda.parse("1 gr")).toString()).toBe("4 gp");
	});

	test("infers 1 br == 20 gp via Zelda's internal ladder (1 br = 5 gr)", () => {
		expect(CurrencyPf2e.from(CurrencyZelda.parse("1 br")).toString()).toBe("20 gp");
	});

	test("infers 1 gr == 40 sp via PF2e's internal ladder (1 gp = 10 sp)", () => {
		expect(CurrencyPf2e.from(CurrencyZelda.parse("1 gr")).toValue("sp")).toBe(40);
	});

	test("infers 2 pp == 5 gr by inverting the rate for the reverse direction", () => {
		expect(CurrencyZelda.from(CurrencyPf2e.parse("2 pp")).toString()).toBe("5 gr");
	});

	test("a system with no declared or inferable rate converts to empty", () => {
		// DnD5e declares no rates and nothing declares a rate to/from DnD5e, so there is no path.
		expect(CurrencyDnD5e.from(CurrencyZelda.parse("1 gr")).isEmpty).toBe(true);
		expect(CurrencyZelda.from(undefined as any).isEmpty).toBe(true);
	});

});