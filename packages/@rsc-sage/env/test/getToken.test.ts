import { afterEach, describe, expect, test } from "vitest";
import { getToken } from "../build/index.js";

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

describe("getToken", () => {

	test(`getToken() throws "Environment Variable Missing: botToken" when the key is absent`, () => {
		expect(getToken).toThrow("Environment Variable Missing: botToken");
	});

	test(`getToken() resolves the injected \`botToken="token-one"\``, () => {
		injectArg("botToken", "token-one");
		expect(getToken()).toBe("token-one");
	});

	test(`DESIGN: getToken() is intentionally NOT cached ("Should only ever be called once, on application start, so not cached") — replacing the argv pair in place to \`botToken="token-two"\` changes the next result`, () => {
		injectArg("botToken", "token-one");
		expect(getToken()).toBe("token-one");
		injectArg("botToken", "token-two");
		expect(getToken()).toBe("token-two");
	});

	test(`QUIRK: pushing a second pair does not override — the argv scan is first-match-wins, so \`botToken="token-two"\` loses to the earlier \`botToken="token-one"\``, () => {
		injectArg("botToken", "token-one");
		process.argv.push(`botToken="token-two"`);
		expect(getToken()).toBe("token-one");
	});

	test(`getToken() throws for an empty token \`botToken=""\` — the validator requires length > 0 and null values are skipped`, () => {
		injectArg("botToken", "");
		expect(getToken).toThrow("Environment Variable Missing: botToken");
	});

	test(`DESIGN NOTE: logAndReturn masks Token keys in the trace log only — the returned value stays raw`, () => {
		injectArg("botToken", "SECRET123");
		expect(getToken()).toBe("SECRET123");
	});

});
