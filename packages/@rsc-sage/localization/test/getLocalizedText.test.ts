import { describe, expect, test } from "vitest";
import { getLocalizedText, hasLocalizedText } from "../build/index.js";

describe("getLocalizedText", () => {

	test("interpolates #{0} and #{1} placeholders", () => {
		expect(getLocalizedText("X_OF_Y", "en-US", 1, 2)).toBe("1 of 2");
		expect(getLocalizedText("PAGE_X_OF_Y", "en-US", 1, 3)).toBe("Page 1 of 3");
	});

	test("DESIGN the # is placeholder syntax, not literal output", () => {
		expect(getLocalizedText("CHARACTER_S_CREATED", "en-US", "Bob")).toBe(`Character "Bob" created.`);
	});

	test("extra args are ignored", () => {
		expect(getLocalizedText("X_OF_Y", "en-US", 1, 2, 3)).toBe("1 of 2");
	});

	test("unfilled placeholders survive verbatim", () => {
		expect(getLocalizedText("UPDATE_S_?", "en-US")).toBe(`Update "#{0}"?`);
	});

	test("unknown langs fall back to en-US", () => {
		expect(getLocalizedText("DICE", "de-DE" as any)).toBe("Dice");
	});

	test("unknown keys throw a typeError instead of leaking stringFormat internals", () => {
		expect(() => getLocalizedText("NOPE" as any, "en-US")).toThrowError(/The "key" argument must be a valid LocalizedTextKey\. Received type string \('NOPE'\)/);
	});

	test("_WIKI keys auto-inject the wiki url as arg0", () => {
		expect(getLocalizedText("MACROS_WIKI", "en-US")).toBe(`For information about macros, see our [wiki](<https://github.com/rpg-sage-creative/rpg-sage/wiki/Dice-Macros>).`);
	});

	test("_WIKI keys keep their trailing punctuation and url anchors", () => {
		const text = getLocalizedText("IMPORT_CHARACTERS_WIKI", "en-US");
		expect(text).toContain(`#importing-characters`);
		// unlike MACROS_WIKI, this template ends at the link with no trailing period.
		expect(text).toMatch(/\[wiki\]\(<[^>]+>\)$/);
	});

	test("explicit args override _WIKI auto-injection", () => {
		expect(getLocalizedText("MACROS_WIKI", "en-US", "custom")).toBe(`For information about macros, see our [wiki](<custom>).`);
	});

	test("every _WIKI key resolves a wiki url", () => {
		const wikiKeys = ["IMPORT_CHARACTERS_WIKI", "REIMPORT_CHARACTERS_WIKI", "MACROS_WIKI"];
		wikiKeys.forEach(key => {
			expect(getLocalizedText(key as any, "en-US")).not.toContain("#{0}");
		});
	});

	test("discord policy links embed in username errors", () => {
		const banned = getLocalizedText("USERNAME_S_BANNED", "en-US", "x");
		expect(banned).toContain(`"x"`);
		expect(banned).toContain(`[(Discord Policy)](<https://discord.com/developers/docs/resources/user>)`);
		expect(getLocalizedText("USERNAME_TOO_LONG", "en-US")).toMatch(/too long\. \[\(Discord Policy\)\]/);
	});

	test("multi-line templates survive interpolation", () => {
		const text = getLocalizedText("PATHBUILDER_IMPORT_STATUS_S_X", "en-US", "disabled", "12345");
		expect(text).toContain(`> disabled`);
		expect(text).toContain(`id=12345`);
		expect(text.split("\n").length).toBeGreaterThan(10);
	});

	test("hasLocalizedText guards dynamic keys", () => {
		expect(hasLocalizedText("DICE")).toBe(true);
		expect(hasLocalizedText("NOPE")).toBe(false);
		const dynamic: string = "DICE";
		if (hasLocalizedText(dynamic)) {
			expect(getLocalizedText(dynamic, "en-US")).toBe("Dice");
		}
	});

});
