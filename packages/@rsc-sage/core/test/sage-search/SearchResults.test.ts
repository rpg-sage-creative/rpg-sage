import { describe, expect, test } from "vitest";
import { UNICODE_A_TO_Z, UNICODE_ZERO_TO_TEN } from "../../build/sage-search/SearchResults.js";

// the SearchResults class itself needs search-utils fixtures (HasScoredSearchables/SearchInfo);
// these exported menu-emoji constants are pinned here as the standalone-testable surface

describe("SearchResults unicode constants", () => {

	test("UNICODE_ZERO_TO_TEN covers digits 0-9 plus the keycap ten", () => {
		expect(UNICODE_ZERO_TO_TEN).toHaveLength(11);
		expect(UNICODE_ZERO_TO_TEN[0]).toBe("0⃣");
		expect(UNICODE_ZERO_TO_TEN[9]).toBe("9⃣");
		expect(UNICODE_ZERO_TO_TEN[10]).toBe("🔟");
	});

	test("UNICODE_A_TO_Z covers the 26 regional-indicator letters", () => {
		expect(UNICODE_A_TO_Z).toHaveLength(26);
		expect(UNICODE_A_TO_Z[0]).toBe("🇦");
		expect(UNICODE_A_TO_Z[25]).toBe("🇿");
	});

	test("the menu emoji arrays are distinct", () => {
		expect(UNICODE_ZERO_TO_TEN).not.toEqual(UNICODE_A_TO_Z);
	});

});