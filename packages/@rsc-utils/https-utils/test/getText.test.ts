import { tagLiterals } from "@rsc-tools/dev-scripts";
import { describe, expect, test } from "vitest";
import { getText } from "../build/index.js";

describe("https", () => {
	describe("getText", () => {

		const urlOne = "https://code.rpgsage.app/test/json/some.json";
		test(tagLiterals`getText(${urlOne})`, async () => {
			const text = await getText(urlOne);
			expect(typeof text).toBe("string");
			expect(text.length).toBeGreaterThan(0);
			// mirrors the getJson proof: this endpoint returns a JSON array
			expect(Array.isArray(JSON.parse(text))).toBe(true);
		});

	});
});
