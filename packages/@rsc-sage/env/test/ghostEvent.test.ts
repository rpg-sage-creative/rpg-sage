import { afterEach, describe, expect, test } from "vitest";
import { ghostEvent } from "../build/index.js";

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

// DESIGN NOTE: ghostMode is read at MODULE LOAD via getFromProcessSafely(val => val === true, "ghostMode").
// argv and process.env values are always strings, so the `=== true` validator can never pass through them —
// only a JSON boolean in config/env.json (with the --getFromEnvJson flag) could enable ghost mode.
// That channel reads the developer's real ./config/env.json, so these pins cover the reachable surface only.

describe("ghostEvent", () => {

	test(`ghostEvent(serverId, userId) === false by default — ghost mode is off`, () => {
		expect(ghostEvent("123456789012345678", "223456789012345678")).toBe(false);
	});

	test(`ghostEvent(undefined, undefined) === false — even nil server/user short-circuit to false while ghost mode is off`, () => {
		expect(ghostEvent(undefined, undefined)).toBe(false);
	});

	test(`QUIRK: \`ghostMode="true"\` in argv never enables ghost mode — the validator requires boolean true and argv only carries strings`, () => {
		injectArg("ghostMode", "true");
		expect(ghostEvent(undefined, undefined)).toBe(false);
	});

	test(`QUIRK: process.env.ghostMode="true" fails the same boolean validator`, () => {
		process.env.ghostMode = "true";
		expect(ghostEvent(undefined, undefined)).toBe(false);
		delete process.env.ghostMode;
	});

	test(`DESIGN: the approval lists are resolved at module load and immutable for the process lifetime — \`ghostServerIds\` injected after import is invisible to isApprovedServerId, and ghost mode stays off anyway`, () => {
		injectArg("ghostServerIds", "323456789012345678");
		expect(ghostEvent("323456789012345678", "123456789012345678")).toBe(false);
	});

	test(`ghostEvent({ id }, { did }) accepts HasIds shapes and still returns false while ghost mode is off`, () => {
		expect(ghostEvent({ id:"123456789012345678" }, { did:"223456789012345678" })).toBe(false);
	});

});
