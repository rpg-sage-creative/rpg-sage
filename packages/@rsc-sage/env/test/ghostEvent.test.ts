import { afterEach, describe, expect, test } from "vitest";
import { ghostEvent } from "../build/index.js";
import { testing } from "../build/internal/index.js";

const injectedKeys = new Set<string>();

function injectArg(key: string, value: string): void {
	process.argv = process.argv.filter(arg => !arg.startsWith(`${key}=`));
	process.argv.push(`${key}=${value}`);
	injectedKeys.add(key);
}

afterEach(() => {
	// clean argv first so the ghostMode restore below re-reads a clean env
	process.argv = process.argv.filter(arg => ![...injectedKeys].some(key => arg.startsWith(`${key}=`)));
	injectedKeys.clear();
	// restore the env-derived ghostMode default (off in the test run) so injections don't leak
	testing.setGhostMode();
});

// DESIGN NOTE: ghostMode is read at MODULE LOAD via getBoolean("ghostMode", true), which uses parseBoolean —
// so booleans and string forms ("true", "t", "yes", "y", "1") from argv, process.env, or config/env.json all parse.
// But the value is captured once at import: anything injected into argv/process.env after the module loads is
// invisible to ghostEvent. Use the internal testing seam (testing.setGhostMode(bool)) to inject for tests;
// call it with no argument (as afterEach does) to re-read the env and restore the default.

describe("ghostEvent", () => {

	test(`ghostEvent(serverId, userId) === false by default — ghost mode is off`, () => {
		expect(ghostEvent("123456789012345678", "223456789012345678")).toBe(false);
	});

	test(`ghostEvent(undefined, undefined) === false — even nil server/user short-circuit to false while ghost mode is off`, () => {
		expect(ghostEvent(undefined, undefined)).toBe(false);
	});

	test(`testing.setGhostMode(true) enables ghost mode — nil server/user ghosts`, () => {
		testing.setGhostMode(true);
		expect(ghostEvent(undefined, undefined)).toBe(true);
	});

	test(`testing.setGhostMode(true) ghosts unapproved ids — the approval lists are empty in tests, so every server/user ghosts`, () => {
		testing.setGhostMode(true);
		expect(ghostEvent("123456789012345678", "223456789012345678")).toBe(true);
	});

	test(`testing.setGhostMode(true) ghosts HasIds shapes when neither id nor did is approved`, () => {
		testing.setGhostMode(true);
		expect(ghostEvent({ id:"123456789012345678" }, { did:"223456789012345678" })).toBe(true);
	});

	test(`testing.setGhostMode(false) turns ghost mode back off — explicit false does not fall through to the env read`, () => {
		testing.setGhostMode(true);
		expect(ghostEvent(undefined, undefined)).toBe(true);
		testing.setGhostMode(false);
		expect(ghostEvent(undefined, undefined)).toBe(false);
	});

	test(`DESIGN: setGhostMode() with no argument re-reads the env — an injected \`ghostMode=true\` in argv is picked up on demand`, () => {
		injectArg("ghostMode", "true");
		testing.setGhostMode();
		expect(ghostEvent(undefined, undefined)).toBe(true);
	});

	test(`QUIRK: \`ghostMode="true"\` in argv never enables ghost mode on its own — parseBoolean would accept the string, but ghostMode is captured at module load before any injection`, () => {
		injectArg("ghostMode", "true");
		expect(ghostEvent(undefined, undefined)).toBe(false);
	});

	test(`QUIRK: process.env.ghostMode="true" is invisible for the same reason — env is read at module load, not per call`, () => {
		process.env.ghostMode = "true";
		expect(ghostEvent(undefined, undefined)).toBe(false);
		delete process.env.ghostMode;
	});

	test(`DESIGN: the approval lists are resolved at module load and immutable for the process lifetime — \`ghostServerIds\` injected after import is invisible to isApprovedServerId, and ghost mode stays off anyway`, () => {
		injectArg("ghostServerIds", "323456789012345678");
		expect(ghostEvent("323456789012345678", "123456789012345678")).toBe(false);
	});

});