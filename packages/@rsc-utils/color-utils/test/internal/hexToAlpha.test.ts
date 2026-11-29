import { describe, expect, test } from "vitest";
import { hexToAlpha } from "../../build/internal/hexToAlpha.js";

// the mapping is monotonic (parseInt / 255 rounded to 2 decimals), so boundaries and rounding edges prove it — see TESTS-PROGRESS.md
describe("color", () => {
	describe("hexToAlpha", () => {

		describe("boundaries", () => {

			test(`"00" → 0`, () => {
				expect(hexToAlpha("00")).toBe(0);
			});

			test(`"ff" → 1`, () => {
				expect(hexToAlpha("ff")).toBe(1);
			});

			test(`hex digits are case-insensitive: "FF" → 1`, () => {
				expect(hexToAlpha("FF")).toBe(1);
			});

		});

		describe("rounding to two decimals collapses neighbors", () => {

			test(`QUIRK: "7f" (0.498) and "80" (0.502) both round to 0.5`, () => {
				expect(hexToAlpha("7f")).toBe(0.5);
				expect(hexToAlpha("80")).toBe(0.5);
			});

			test(`QUIRK: "01" (0.0039) rounds down to 0 — indistinguishable from transparent`, () => {
				expect(hexToAlpha("01")).toBe(0);
			});

			test(`QUIRK: "fe" (0.996) rounds up to 1 — indistinguishable from opaque`, () => {
				expect(hexToAlpha("fe")).toBe(1);
			});

		});

		describe("quirks", () => {

			test(`non-hex input yields NaN — the internal function trusts its callers`, () => {
				expect(hexToAlpha("gg")).toBeNaN();
			});

		});

	});
});
