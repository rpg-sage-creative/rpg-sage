import { afterEach, describe, expect, test } from "vitest";
import { getPort } from "../build/index.js";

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

describe("getPort", () => {

	test(`getPort("missing") throws "Environment Variable Missing: missingPort" — the env key is lowercased before lookup`, () => {
		expect(() => getPort("Missing")).toThrow("Environment Variable Missing: missingPort");
	});

	test(`getPort("missing", true) === undefined when the \`missingPort\` key is absent`, () => {
		expect(getPort("missing", true)).toBeUndefined();
	});

	test(`getPort("bot") resolves the injected \`botPort="3000"\` to the number 3000`, () => {
		injectArg("botPort", "3000");
		expect(getPort("bot")).toBe(3000);
	});

	test(`getPort("low", true) === undefined at the boundary \`lowPort="1023"\` — the validator requires port > 1023`, () => {
		injectArg("lowPort", "1023");
		expect(getPort("low", true)).toBeUndefined();
	});

	test(`getPort("max") === 65535 at the upper boundary \`maxPort="65535"\``, () => {
		injectArg("maxPort", "65535");
		expect(getPort("max")).toBe(65535);
	});

	test(`getPort("over", true) === undefined past the 16-bit max \`overPort="65536"\``, () => {
		injectArg("overPort", "65536");
		expect(getPort("over", true)).toBeUndefined();
	});

	test(`getPort("text", true) === undefined for a non-numeric string \`textPort="abc"\``, () => {
		injectArg("textPort", "abc");
		expect(getPort("text", true)).toBeUndefined();
	});

	test(`QUIRK: the cache key preserves server case but the env key does not — getPort("Svc") and getPort("svc") are separate cache entries that both resolve \`svcPort="3001"\``, () => {
		injectArg("svcPort", "3001");
		const upper = getPort("Svc");
		const lower = getPort("svc");
		expect(upper).toBe(3001);
		expect(lower).toBe(3001);
	});

	test(`DESIGN: the first resolution wins regardless of caller mode (as in getId) — getPort("gone", true) caches undefined, so a later strict getPort("gone") returns the cached value even after \`gonePort="3002"\` is injected`, () => {
		expect(getPort("gone", true)).toBeUndefined();
		injectArg("gonePort", "3002");
		expect(getPort("gone")).toBeUndefined();
	});

});
