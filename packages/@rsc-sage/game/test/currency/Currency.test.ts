import { describe, expect, test } from "vitest";
import { Currency } from "../../build/currency/Currency.js";
import { CurrencyDnD5e } from "../../build/systems/dnd5e/currency/CurrencyDnD5e.js";
import { CurrencyPf2e } from "../../build/systems/p20/pf2e/currency/CurrencyPf2e.js";
import { CurrencySf2e } from "../../build/systems/p20/sf2e/currency/CurrencySf2e.js";

// DnD5e denominations relative to the default gp (value 1):
// cp .01, sp .1, ep .5, gp 1, pp 10
const core = (c:any) => ({ cp:c.cp, sp:c.sp, ep:c.ep, gp:c.gp, pp:c.pp, neg:c.neg });
// TYPING GAP: the static parse is declared to return AnyCurrency; at runtime it is a CurrencyDnD5e
const parse = (v:any) => CurrencyDnD5e.parse(v) as CurrencyDnD5e;

describe("Currency construction and metadata", () => {

	test("a fresh currency is empty with a zero default value", () => {
		const c = new CurrencyDnD5e();
		expect(c.isEmpty).toBe(true);
		expect(c.toValue()).toBe(0);
		expect(String(c)).toBe("");
	});

	test("denominationKeys lists every denomination in declared order", () => {
		expect(parse("1 gp").denominationKeys).toEqual([ "cp","sp","ep","gp","pp" ]);
	});

	test("gameSystem comes from the core", () => {
		expect(new CurrencyDnD5e().gameSystem).toBe("DnD5e");
	});

	test("hasDenomination narrows known keys and rejects unknown ones", () => {
		const c = parse("1 gp");
		expect(c.hasDenomination("gp")).toBe(true);
		expect(c.hasDenomination("xx")).toBe(false);
	});

	test("the constructor ensures every denomination key exists on the core", () => {
		expect(core(new CurrencyDnD5e().toJSON())).toEqual({ cp:0, sp:0, ep:0, gp:0, pp:0, neg:false });
	});

	test("handleUpdates recomputes gpValue and weight after construction", () => {
		const c = parse("1 gp 2 sp");
		expect(c.gpValue).toBe(1.2);
		expect(c.weight).toEqual({ oz:1, lb:0.1 }); // 3 coins -> round(3/3,.1)=1oz, round(3/50,.1)=0.1lb
	});

});

describe("Currency parse", () => {

	test("parses a multi-denomination string into the core", () => {
		expect(core(parse("1 gp 2 sp").toJSON())).toEqual({ cp:0, sp:2, ep:0, gp:1, pp:0, neg:false });
	});

	test("a number parses into the default denomination", () => {
		expect(core(parse(5).toJSON()).gp).toBe(5);
	});

	test("DESIGN: a fractional value spills into the tenth denomination", () => {
		expect(core(parse(2.1).toJSON())).toMatchObject({ gp:2, sp:1 });
	});

	test("a leading minus sets the negative flag", () => {
		const c = parse("-3 gp");
		expect(c.neg).toBe(true);
		expect(String(c)).toBe("-3 gp");
	});

	test("an explicit decimal separator argument parses euro numbers", () => {
		expect(core(CurrencyDnD5e.parse("2,1 gp", ",").toJSON())).toMatchObject({ gp:2, sp:1 });
	});

	test("an empty/nil parse yields an empty currency", () => {
		expect(CurrencyDnD5e.parse(undefined as any).isEmpty).toBe(true);
	});

	test("static parse of a Currency instance converts/clones it", () => {
		expect(core(CurrencyDnD5e.parse(parse("1 gp")).toJSON()).gp).toBe(1);
	});

});

describe("Currency toValue and toString", () => {

	test("toValue defaults to the gp (value 1) denomination total", () => {
		expect(parse("1 gp 2 sp").toValue()).toBe(1.2);
	});

	test("DESIGN: toValue in another denomination re-expresses the total", () => {
		const c = parse("1 gp");
		expect(c.toValue("gp")).toBe(1);
		expect(c.toValue("sp")).toBe(10);
		expect(c.toValue("pp")).toBeCloseTo(0.1, 5);
	});

	test("toString lists non-zero denominations biggest to smallest", () => {
		expect(String(parse("1 gp 2 sp"))).toBe("1 gp, 2 sp");
	});

	test("toString with a denomKey rolls larger denominations down", () => {
		expect(parse("1 pp").toString("gp")).toBe("10 gp");
	});

	test("the negative flag prefixes a minus sign", () => {
		expect(String(parse("-3 gp"))).toBe("-3 gp");
	});

	test("addCommas groups large values", () => {
		expect(String(parse("1000 gp"))).toBe("1,000 gp");
	});

});

describe("Currency add", () => {

	test("adds a parsed string and a value/denomination pair", () => {
		const c = parse("1 gp");
		c.add("2 sp").add(3,"cp");
		expect(core(c.toJSON())).toEqual({ cp:3, sp:2, ep:0, gp:1, pp:0, neg:false });
	});

	test("equal and opposite values zero out", () => {
		const c = parse("1 gp");
		c.add("-1 gp");
		expect(c.isEmpty).toBe(true);
	});

	test("same-sign addition keeps the flag and grows values", () => {
		const c = parse("-1 gp");
		c.add("-2 sp");
		expect(core(c.toJSON())).toMatchObject({ sp:2, gp:1, neg:true });
	});

	test("DESIGN: adding a larger opposite value flips to negative via make-change", () => {
		const c = parse("1 sp"); // 0.1 gp
		c.add("-1 gp"); // -1 gp -> net -0.9 represented as -(ep + 4sp)
		expect(core(c.toJSON())).toMatchObject({ ep:1, sp:4, neg:true });
	});

	test("add returns this for chaining", () => {
		const c = parse("1 gp");
		expect(c.add("1 sp")).toBe(c);
	});

});

describe("Currency subtract", () => {

	test("subtracts with change, drawing on the electrum denomination", () => {
		const c = parse("1 gp"); // 10 sp worth
		c.subtract("1 sp"); // leaves 9 sp, but make-change renders it as ep + sp
		expect(core(c.toJSON())).toMatchObject({ ep:1, sp:4 });
	});

	test("subtracting the exact value empties the currency", () => {
		const c = parse("1 gp");
		c.subtract("1 gp");
		expect(c.isEmpty).toBe(true);
	});

	test("subtracting more than held flips to negative", () => {
		const c = parse("1 sp");
		c.subtract("1 gp");
		expect(c.neg).toBe(true);
		expect(String(c)).toBe("-1 ep, 4 sp");
	});

	test("subtract returns this for chaining", () => {
		const c = parse("5 gp");
		expect(c.subtract("1 gp")).toBe(c);
	});

});

describe("Currency multiply", () => {

	test("scales by repeated addition", () => {
		const c = parse("2 gp");
		c.multiply(3);
		expect(core(c.toJSON()).gp).toBe(6);
	});

	test("multiplying by zero zeroes out", () => {
		const c = parse("2 gp");
		c.multiply(0);
		expect(c.isEmpty).toBe(true);
	});

	test("QUIRK: multiplying by +/-1 is a no-op (iterations = |times| - 1)", () => {
		const c = parse("2 gp");
		c.multiply(-1); // iterations 0 -> the sign-inversion branch never runs
		expect(c.neg).toBe(false);
		expect(String(c)).toBe("2 gp");
	});

	test("multiplying by a negative with magnitude > 1 flips the sign", () => {
		const c = parse("2 gp");
		c.multiply(-2); // one iteration adds a clone (4 gp), then inverts to negative
		expect(c.neg).toBe(true);
	});

	test("multiplying by a negative refreshes the cached value to reflect the debt", () => {
		const c = parse("2 gp");
		c.multiply(-2); // 2 gp * -2 = -4 gp
		expect(c.neg).toBe(true);
		expect(c.toValue()).toBe(-4); // the cached value must follow the flipped flag, not stay positive
	});

	test("multiply returns this", () => {
		const c = parse("1 gp");
		expect(c.multiply(2)).toBe(c);
	});

});

describe("Currency math", () => {

	test("+ delegates to add", () => {
		const c = parse("1 gp");
		c.math("+", 2, "sp");
		expect(core(c.toJSON())).toMatchObject({ sp:2, gp:1 });
	});

	test("- delegates to subtract", () => {
		const c = parse("1 gp");
		c.math("-", 1, "sp");
		expect(core(c.toJSON())).toMatchObject({ ep:1, sp:4 });
	});

	test("* delegates to multiply", () => {
		const c = parse("1 gp");
		c.math("*", 2);
		expect(core(c.toJSON()).gp).toBe(2);
	});

	test("an unimplemented operator logs and returns this unchanged", () => {
		const c = parse("1 gp");
		expect(c.math("/" as any, 2)).toBe(c);
	});

});

describe("Currency simplify", () => {

	test("rolls smaller denominations up to the default", () => {
		expect(core(parse("10 sp").simplify().toJSON())).toMatchObject({ gp:1, sp:0 });
	});

	test("cascades multiple denominations up to gold", () => {
		expect(core(parse("100 cp").simplify().toJSON())).toMatchObject({ gp:1, sp:0, cp:0 });
	});

	test("simplify to a target denomination converts larger down", () => {
		expect(core(parse("1 gp").simplify("sp").toJSON())).toMatchObject({ sp:10, gp:0 });
	});

	test("simplify returns this", () => {
		const c = parse("10 sp");
		expect(c.simplify()).toBe(c);
	});

});

describe("Currency zeroOut", () => {

	test("clears every denomination and the negative flag", () => {
		const c = parse("-1 gp 2 sp");
		c.zeroOut();
		expect(core(c.toJSON())).toEqual({ cp:0, sp:0, ep:0, gp:0, pp:0, neg:false });
	});

	test("zeroOut returns this", () => {
		const c = parse("1 gp");
		expect(c.zeroOut()).toBe(c);
	});

});

describe("Currency clone", () => {

	test("a plain clone copies values and flag", () => {
		const c = parse("1 gp");
		expect(c.clone().neg).toBe(false);
		expect(core(c.clone().toJSON()).gp).toBe(1);
	});

	test("clone({neg}) overrides the flag", () => {
		expect(parse("1 gp").clone({ neg:true }).neg).toBe(true);
	});

	test("clone({invert}) flips the flag", () => {
		expect(parse("1 gp").clone({ invert:true }).neg).toBe(true);
	});

	test("the clone is a distinct instance", () => {
		const c = parse("1 gp");
		expect(c.clone()).not.toBe(c);
	});

});

describe("Currency comparison", () => {

	test("lessThan, greaterThan and equalTo compare by value", () => {
		const a = parse("1 gp");
		const b = parse("2 gp");
		expect(a.lessThan(b)).toBe(true);
		expect(b.greaterThan(a)).toBe(true);
		expect(a.equalTo("1 gp")).toBe(true);
	});

	test("compareTo returns -1, 0 or +1", () => {
		expect(parse("1 gp").compareTo(parse("2 gp"))).toBe(-1);
		expect(parse("1 gp").compareTo(parse("1 gp"))).toBe(0);
	});

	test("DESIGN: an empty other currency compares against zero", () => {
		expect(parse("1 gp").compareTo(new CurrencyDnD5e())).toBe(1);
	});

	test("DESIGN: an incompatible non-empty currency is treated as less", () => {
		const fake = { gameSystem:"PF2E", isEmpty:false, toValue:() => 5, clone:() => parse("1 gp") } as any;
		expect(parse("1 gp").compareTo(fake)).toBe(1); // conversion yields empty -> +1
	});

	test("static compare parses both sides", () => {
		expect(CurrencyDnD5e.compare("1 gp","2 gp")).toBe(-1);
	});

	test("DESIGN: cross-system compareTo converts the other currency before comparing", () => {
		// PF2e sp and SF2e credits exchange 1:1, so convertedOther.toValue() equals other.toValue() here.
		// This exercises the cross-system path; current 1:1 data cannot distinguish converted vs unconverted.
		expect(CurrencyPf2e.parse("3 sp").compareTo(CurrencySf2e.parse("3 credits"))).toBe(0);
		expect(CurrencyPf2e.parse("3 sp").compareTo(CurrencySf2e.parse("4 credits"))).toBe(-1);
	});

});

describe("Currency static registry", () => {

	test("new returns an instance for a registered system", () => {
		expect(Currency.new("DnD5e")?.gameSystem).toBe("DnD5e");
	});

	test("new returns undefined for an unknown or nil system", () => {
		expect(Currency.new("Nope" as any)).toBeUndefined();
		expect(Currency.new()).toBeUndefined();
	});

	test("isDenominationKey matches a lowercase denomination of the system", () => {
		expect(Currency.isDenominationKey({ code:"DnD5e" } as any, "gp")).toBe(true);
	});

	test("isDenominationKey is case-sensitive on the lowercase argument", () => {
		// TYPING GAP: the parameter is typed Lowercase<string>; this pin passes uppercase on purpose
		expect(Currency.isDenominationKey({ code:"DnD5e" } as any, "GP" as Lowercase<string>)).toBe(false);
	});

	test("isDenominationKey is false for an unknown system or nil", () => {
		expect(Currency.isDenominationKey({ code:"DnD5e" } as any, "xx")).toBe(false);
		expect(Currency.isDenominationKey(undefined, "gp")).toBe(false);
	});

	test("registerCurrency rejects a duplicate game system", () => {
		expect(() => Currency.registerCurrency(CurrencyDnD5e as any)).toThrowError(/Already Registered/);
	});

	test("the abstract base statics throw Not Implemented", () => {
		expect(() => Currency.compare(1 as any, 2 as any)).toThrowError(/Not Implemented/);
		expect(() => Currency.from()).toThrowError(/Not Implemented/);
		expect(() => Currency.parse(1 as any)).toThrowError(/Not Implemented/);
		expect(() => Currency.sum()).toThrowError(/Not Implemented/);
	});

	test("the base GameSystem defaults to None", () => {
		expect(Currency.GameSystem).toBe("None");
	});

});

describe("CurrencyDnD5e specifics", () => {

	test("rounded denomination getters expose the core values", () => {
		const c = parse("1 gp 2 sp 3 cp");
		expect([ c.gp, c.sp, c.cp ]).toEqual([ 1, 2, 3 ]);
	});

	test("calculateWeight derives ounces and pounds from the coin count", () => {
		expect(CurrencyDnD5e.calculateWeight(parse("100 cp"))).toEqual({ oz:33.3, lb:2 });
	});

	test("toGpString renders a gp amount with sub-gold denominations", () => {
		expect(CurrencyDnD5e.toGpString(1.5)).toBe("1 gp, 5 sp");
	});

	test("from clones a same-system currency and empties on nil", () => {
		expect(CurrencyDnD5e.from(parse("1 gp")).toString()).toBe("1 gp");
		expect(CurrencyDnD5e.from(undefined).isEmpty).toBe(true);
	});

	test("sum adds every parsable argument", () => {
		expect(CurrencyDnD5e.sum("1 gp","2 sp").toString()).toBe("1 gp, 2 sp");
	});

	test("the core carries the Currency objectType and gameSystem", () => {
		const json = new CurrencyDnD5e().toJSON();
		expect(json.objectType).toBe("Currency");
		expect(json.gameSystem).toBe("DnD5e");
	});

});
