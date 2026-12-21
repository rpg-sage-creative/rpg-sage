import { tagLiterals } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { beforeAll, describe, expect, test } from "vitest";
import { getText } from "../build/index.js";

let online = false;

beforeAll(async () => {
	online = await hasInternet();
});

describe("https", () => {
	describe("getText", () => {

		const urlOne = "https://code.rpgsage.app/test/json/some.json";
		test(tagLiterals`getText(${urlOne})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const text = await getText(urlOne);
			expect(typeof text).toBe("string");
			expect(text.length).toBeGreaterThan(0);
			// mirrors the getJson proof: this endpoint returns a JSON array
			expect(Array.isArray(JSON.parse(text))).toBe(true);
		});

	});
});