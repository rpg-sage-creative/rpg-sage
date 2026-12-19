import { describe, expect, test } from "vitest";
import { summarizeWealth } from "../../../../../../build/sage-lib/sage/commands/trackers/wealth/summarizeWealth.js";

type WealthInput = Parameters<typeof summarizeWealth>[0];
const wealth = (overrides: Partial<WealthInput> = {}): WealthInput => ({
	name: "Hero", credits: 0, upbs: 0, pp: 1, gp: 2, ep: 3, sp: 4, cp: 5, valuables: ["sword"], ...overrides,
});

describe("summarizeWealth", () => {

	test("without a template it lists every non-zero denomination plus valuables", () => {
		expect(summarizeWealth(wealth()).summary).toBe("**Hero:** 1 pp, 2 gp, 3 ep, 4 sp, 5 cp, sword");
	});

	test("denominations appear in fixed order regardless of insertion", () => {
		const summary = summarizeWealth(wealth({ pp: 0, gp: 3, ep: 0, sp: 2, cp: 1, valuables: [] })).summary;
		expect(summary).toBe("**Hero:** 3 gp, 2 sp, 1 cp");
	});

	test("an all-zero wallet with no valuables reads as empty pockets", () => {
		const summary = summarizeWealth(wealth({ pp: 0, gp: 0, ep: 0, sp: 0, cp: 0, valuables: [] })).summary;
		expect(summary).toBe("**Hero:** *empty pockets*");
	});

	test("valuables alone are listed when no denomination is non-zero", () => {
		const summary = summarizeWealth(wealth({ pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 })).summary;
		expect(summary).toBe("**Hero:** sword");
	});

	test("QUIRK: a summaryTemplate is assigned verbatim — the {denom} placeholder replacements are computed and DISCARDED, so the raw template is returned", () => {
		expect(summarizeWealth(wealth(), "{gp} gold and {cp} copper").summary).toBe("{gp} gold and {cp} copper");
	});

	test("the input object is mutated and returned", () => {
		const input = wealth();
		const result = summarizeWealth(input);
		expect(result).toBe(input);
		expect(input.summary).toBeDefined();
	});

});