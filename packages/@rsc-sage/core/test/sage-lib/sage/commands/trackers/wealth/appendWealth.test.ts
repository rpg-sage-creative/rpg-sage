import { describe, expect, test } from "vitest";
import { appendWealth } from "../../../../../../build/sage-lib/sage/commands/trackers/wealth/appendWealth.js";

type WealthInput = Parameters<typeof appendWealth>[0];
const wealth = (overrides: Partial<WealthInput> = {}): WealthInput => ({
	name: "W", credits: 0, upbs: 0, pp: 0, gp: 0, ep: 0, sp: 0, cp: 0, valuables: [], ...overrides,
});

describe("appendWealth", () => {

	test("adds the matching denominations and merges valuables into the total", () => {
		const total = wealth({ credits: 1, gp: 5, valuables: ["a"] });
		const result = appendWealth(total, wealth({ credits: 2, gp: 3, valuables: ["b"] }));
		expect(result.credits).toBe(3);
		expect(result.gp).toBe(8);
		expect(result.valuables).toEqual(["a", "b"]);
	});

	test("the total is mutated in place and returned", () => {
		const total = wealth({ gp: 1 });
		const result = appendWealth(total, wealth({ gp: 2 }));
		expect(result).toBe(total);
		expect(total.gp).toBe(3);
	});

	test("QUIRK: electrum (ep) is NOT added — appendWealth sums credits/upbs/pp/gp/sp/cp but skips ep, so the modifier's electrum is lost", () => {
		const result = appendWealth(wealth({ ep: 10 }), wealth({ ep: 20 }));
		expect(result.ep).toBe(10); // 10 + 20 should be 30
	});

	test("the returned summary reflects the appended total", () => {
		const result = appendWealth(wealth({ gp: 5 }), wealth({ gp: 3 }));
		expect(result.summary).toBe("**W:** 8 gp");
	});

	test("a summaryTemplate is passed through to summarizeWealth (placeholders unreplaced)", () => {
		const result = appendWealth(wealth({ gp: 5 }), wealth({ gp: 3 }), "{gp} gold");
		expect(result.summary).toBe("{gp} gold");
	});

});