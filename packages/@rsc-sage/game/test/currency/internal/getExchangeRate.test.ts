import { describe, expect, test } from "vitest";
import { getExchangeRate } from "../../../build/currency/internal/getExchangeRate.js";

const denom = (value:number) => ({ value } as any);

describe("getExchangeRate", () => {

	test("divides the from value by the to value", () => {
		expect(getExchangeRate(denom(1), denom(0.1))).toBeCloseTo(10, 5); // gp -> sp
	});

	test("the inverse rate is fractional", () => {
		expect(getExchangeRate(denom(0.1), denom(1))).toBeCloseTo(0.1, 5); // sp -> gp
	});

	test("the same denomination has a rate of one", () => {
		expect(getExchangeRate(denom(1), denom(1))).toBe(1);
	});

	test("a larger-to-smaller rate exceeds one", () => {
		expect(getExchangeRate(denom(10), denom(1))).toBe(10); // pp -> gp
	});

});
