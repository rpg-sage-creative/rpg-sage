import { describe, expect, test } from "vitest";
import { markRollData } from "../../../build/dice/markup/markRollData.js";
import { markAsAboveThreshold, markAsBelowThreshold, markAsDropped, markAsExploded, markAsExplosion, markAsFixed, markAsMax, markAsMin } from "../../../build/dice/markup/index.js";

const roll = (over:any) => ({ dieSize:6, index:0, initialValue:4, value:4, text:"", ...over });
const marked = (over:any) => { const r = roll(over); markRollData(r); return r.text; };

describe("markup primitives", () => {

	test("markAsDropped wraps in a strike tag", () => {
		expect(markAsDropped(4)).toBe("<s>4</s>");
	});

	test("markAsMax bolds, markAsMin italicizes", () => {
		expect(markAsMax(6)).toBe("<b>6</b>");
		expect(markAsMin(1)).toBe("<i>1</i>");
	});

	test("markAsFixed appends an f, markAsExploded a subscript x", () => {
		expect(markAsFixed(3)).toBe("3f");
		expect(markAsExploded(4)).toBe("4ₓ");
	});

	test("markAsExplosion appends a superscript plus", () => {
		expect(markAsExplosion(4)).toBe("4⁺");
	});

	test("markAsAboveThreshold renders threshold, down-arrow and superscript value", () => {
		expect(markAsAboveThreshold(5, 10)).toBe("10↧⁵");
	});

	test("markAsBelowThreshold uses the up-arrow", () => {
		expect(markAsBelowThreshold(3, 10)).toBe("10↥³");
	});

	test("a fixed threshold mark appends the superscript f", () => {
		expect(markAsAboveThreshold(5, 10, true)).toBe("10↧⁵ᶠ");
	});

});

describe("markRollData", () => {

	test("a plain roll renders its value as text", () => {
		expect(marked({})).toBe("4");
	});

	test("a max roll is bolded", () => {
		expect(marked({ isMax:true, value:6 })).toBe("<b>6</b>");
	});

	test("a min roll is italicized", () => {
		expect(marked({ isMin:true, value:1 })).toBe("<i>1</i>");
	});

	test("a dropped roll is struck", () => {
		expect(marked({ isDropped:true })).toBe("<s>4</s>");
	});

	test("a fixed roll (no threshold) gets the f suffix", () => {
		expect(marked({ isFixed:true, value:3 })).toBe("3f");
	});

	test("an exploded roll gets the subscript x", () => {
		expect(marked({ isExploded:true })).toBe("4ₓ");
	});

	test("an explosion result gets the superscript plus", () => {
		expect(marked({ isExplosion:true })).toBe("4⁺");
	});

	test("DESIGN: an above-threshold roll renders threshold-arrow-superscript value", () => {
		expect(marked({ isAboveThreshold:true, threshold:10, value:5 })).toBe("10↧⁵");
	});

	test("a below-threshold roll uses the up-arrow", () => {
		expect(marked({ isBelowThreshold:true, threshold:10, value:5 })).toBe("10↥⁵");
	});

	test("DESIGN: a fixed above-threshold roll uses the superscript f, not the plain suffix", () => {
		expect(marked({ isAboveThreshold:true, threshold:10, value:5, isFixed:true })).toBe("10↧⁵ᶠ");
	});

	test("max and dropped compose (strike outside bold)", () => {
		expect(marked({ isMax:true, value:6, isDropped:true })).toBe("<s><b>6</b></s>");
	});

	test("the text is written back onto the roll data", () => {
		const r = roll({ isMax:true, value:6 });
		markRollData(r);
		expect(r.text).toBe("<b>6</b>");
	});

});
