import { afterEach, describe, expect, test } from "vitest";
import { getIds } from "../build/index.js";

const injectedKeys = new Set<string>();

function injectArg(key: string, value: string): void {
	process.argv = process.argv.filter(arg => !arg.startsWith(`${key}=`));
	process.argv.push(`${key}=${value}`);
	injectedKeys.add(key);
}

afterEach(() => {
	process.argv = process.argv.filter(arg => ![...injectedKeys].some(key => arg.startsWith(`${key}=`)));
	injectedKeys.clear();
});

// DESIGN NOTE: the barrel import evaluates getIds("ghostServer", true) and getIds("ghostUser", true)
// at module load, so those two cache keys are already [] before any test runs — pins below use other names.

describe("getIds", () => {

	test(`getIds("missing") throws "Environment Variable Missing: missingIds"`, () => {
		expect(() => getIds("missing")).toThrow("Environment Variable Missing: missingIds");
	});

	test(`getIds("nil") throws when every comma entry is nil \`nilIds="0000000000000000"\``, () => {
		injectArg("nilIds", "0000000000000000");
		expect(() => getIds("nil")).toThrow("Environment Variable Missing: nilIds");
	});

	test(`getIds("absent", true) === [] when the \`absentIds\` key is absent`, () => {
		expect(getIds("absent", true)).toEqual([]);
	});

	test(`getIds("superAdmin", true) splits the comma-joined pair \`superAdminIds="123456789012345678,223456789012345678"\` into two snowflakes`, () => {
		injectArg("superAdminIds", "123456789012345678,223456789012345678");
		expect(getIds("superAdmin", true)).toEqual(["123456789012345678", "223456789012345678"]);
	});

	test(`getIds("map") wraps a lone snowflake \`mapIds="423456789012345678"\` in a one-element array via the strict path`, () => {
		injectArg("mapIds", "423456789012345678");
		expect(getIds("map")).toEqual(["423456789012345678"]);
	});

	test(`QUIRK: one invalid entry fails the WHOLE list — \`poisonIds="123456789012345678, 223456789012345678"\` (space after comma) fails the every-snowflake validator, so safe mode resolves []`, () => {
		injectArg("poisonIds", "123456789012345678, 223456789012345678");
		expect(getIds("poison", true)).toEqual([]);
	});

	test(`DESIGN: the first resolution wins regardless of caller mode — getIds("admin", true) caches [] before \`adminIds\` exists, so the later strict call returns the cached [] until restart`, () => {
		expect(getIds("admin", true)).toEqual([]);
		injectArg("adminIds", "123456789012345678");
		expect(getIds("admin")).toEqual([]);
	});

	test(`getIds("superAdmin", true) === getIds("superAdmin") — the same cached array instance`, () => {
		injectArg("superAdminIds", "123456789012345678,223456789012345678");
		expect(getIds("superAdmin", true)).toBe(getIds("superAdmin"));
	});

});
