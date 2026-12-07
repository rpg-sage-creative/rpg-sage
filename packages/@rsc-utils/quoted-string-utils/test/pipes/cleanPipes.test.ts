import { describe, expect, test } from "vitest";
import { cleanPipes } from "../../build/index.js";

describe("cleanPipes", () => {

	test("collapses nested pipes by removing the inner pairs", () => {
		expect(cleanPipes("||a ||b|| c||")).toBe("||a b c||");
	});

	test("leaves plain content untouched", () => {
		expect(cleanPipes("plain")).toBe("plain");
	});

	test("leaves a single pipe pair untouched", () => {
		expect(cleanPipes("||hi||")).toBe("||hi||");
	});

	test("preserves surrounding padding", () => {
		expect(cleanPipes("  ||a ||b|| c||  ")).toBe("  ||a b c||  ");
	});

	test("cleans two nesting levels down to one", () => {
		expect(cleanPipes("||a ||b ||c|| d|| e||")).toBe("||a b c d e||");
	});

	test("empty string returns empty", () => {
		expect(cleanPipes("")).toBe("");
	});

	test("QUIRK: empty pipes have no content to match and pass through", () => {
		expect(cleanPipes("||||")).toBe("||||");
	});

	test("QUIRK: two sibling inner pairs merge the boundary characters", () => {
		expect(cleanPipes("||a ||b|| c and ||d|| e||")).toBe("||a b c andd e||");
	});

});
