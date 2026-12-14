import { describe, expect, test } from "vitest";
import { hasSecretFlag } from "../../build/dice/hasSecretFlag.js";

describe("hasSecretFlag", () => {

	test("detects the word secret in a description", () => {
		expect(hasSecretFlag("roll secret")).toBe(true);
	});

	test("matches case-insensitively", () => {
		expect(hasSecretFlag("SECRET")).toBe(true);
	});

	test("QUIRK: requires a word boundary, so 'secretive' does not qualify", () => {
		expect(hasSecretFlag("secretive")).toBe(false);
	});

	test("an ordinary description is not secret", () => {
		expect(hasSecretFlag("normal roll")).toBe(false);
	});

	test("nil is not secret", () => {
		expect(hasSecretFlag(undefined)).toBe(false);
	});

	test("secret embedded with punctuation still matches on the boundary", () => {
		expect(hasSecretFlag("(secret)")).toBe(true);
	});

});
