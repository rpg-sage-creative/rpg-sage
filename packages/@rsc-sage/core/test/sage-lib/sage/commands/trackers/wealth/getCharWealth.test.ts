import { describe, expect, test } from "vitest";
import { getCharWealth } from "../../../../../../build/sage-lib/sage/commands/trackers/wealth/getCharWealth.js";

type CharArg = Parameters<typeof getCharWealth>[0];
// getCharWealth only reads char.name and char.getStat(denomination | "valuables")
const stubChar = (stats: Record<string, string | undefined>, name = "Stub") =>
	({ name, getStat: (key: string) => stats[key] }) as unknown as CharArg;

describe("getCharWealth", () => {

	test("reads each denomination stat and coerces it to a number", () => {
		const wealth = getCharWealth(stubChar({ credits: "5", gp: "10", sp: "3" }));
		expect(wealth).toMatchObject({ name: "Stub", credits: 5, gp: 10, sp: 3 });
	});

	test("missing stats default to zero", () => {
		const wealth = getCharWealth(stubChar({}));
		expect(wealth).toMatchObject({ credits: 0, upbs: 0, pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 });
	});

	test("valuables are split on commas and trimmed", () => {
		const wealth = getCharWealth(stubChar({ valuables: "sword,  shield ,dagger" }));
		expect(wealth.valuables).toEqual(["sword", "shield", "dagger"]);
	});

	test("a missing valuables stat yields an empty list", () => {
		expect(getCharWealth(stubChar({})).valuables).toEqual([]);
	});

	test("the summary is produced by summarizeWealth", () => {
		const wealth = getCharWealth(stubChar({ gp: "10", valuables: "sword" }));
		expect(wealth.summary).toBe("**Stub:** 10 gp, sword");
	});

	test("a summaryTemplate is forwarded to summarizeWealth", () => {
		const wealth = getCharWealth(stubChar({ gp: "10" }), "{gp} gold");
		expect(wealth.summary).toBe("{gp} gold"); // QUIRK: placeholders are not replaced (see summarizeWealth)
	});

});