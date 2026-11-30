import { describe, expect, test } from "vitest";
import { randomBoolean } from "../../build/index.js";

describe("random", () => {
	describe("randomBoolean", () => {

		test(`every call returns a boolean`, () => {
			for (let i = 0; i < 1000; i++) {
				expect(typeof(randomBoolean())).toBe("boolean");
			}
		});

		test(`both true and false appear within 1000 calls`, () => {
			const seen = new Set<boolean>();
			for (let i = 0; i < 1000; i++) {
				seen.add(randomBoolean());
			}
			expect([...seen].sort()).toEqual([false, true]);
		});

	});
});
