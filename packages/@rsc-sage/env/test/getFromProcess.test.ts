import { afterEach, describe, expect, test } from "vitest";
import { getFromProcess, getFromProcessSafely } from "../build/index.js";

const stringValidator = (value: unknown): value is string => typeof(value) === "string";

const injectedKeys = new Set<string>();

/**
 * Injects `key="value"` into process.argv — the package's own documented resolution channel.
 * getFromProcessArgv scans argv FIRST and first-match wins, so any pre-existing pair for
 * the key (including the `codeName=dev` pair injected by the root `pnpm test` script) is
 * removed before pushing ours.
 */
function injectArg(key: string, value: string): void {
	process.argv = process.argv.filter(arg => !arg.startsWith(`${key}=`));
	process.argv.push(`${key}=${value}`);
	injectedKeys.add(key);
}

afterEach(() => {
	process.argv = process.argv.filter(arg => ![...injectedKeys].some(key => arg.startsWith(`${key}=`)));
	injectedKeys.clear();
	delete process.env.probeKey;
});

describe("getFromProcessSafely", () => {

	test(`getFromProcessSafely(stringValidator, "missingKey") === undefined`, () => {
		expect(getFromProcessSafely(stringValidator, "missingKey")).toBeUndefined();
	});

	test(`getFromProcessSafely(stringValidator, "probeKey") resolves argv pair \`probeKey="from-argv"\``, () => {
		injectArg("probeKey", "from-argv");
		expect(getFromProcessSafely<string>(stringValidator, "probeKey")).toBe("from-argv");
	});

	test(`QUIRK: argv is scanned first-match-wins, so a later \`probeKey="second"\` pair loses to the earlier \`probeKey="first"\``, () => {
		injectArg("probeKey", "first");
		process.argv.push(`probeKey="second"`);
		expect(getFromProcessSafely<string>(stringValidator, "probeKey")).toBe("first");
	});

	test(`getFromProcessSafely prefers argv over process.env when both set \`probeKey\``, () => {
		process.env.probeKey = "from-env";
		injectArg("probeKey", "from-argv");
		expect(getFromProcessSafely<string>(stringValidator, "probeKey")).toBe("from-argv");
	});

	test(`getFromProcessSafely(stringValidator, "probeKey") falls through to process.env \`probeKey="from-env"\``, () => {
		process.env.probeKey = "from-env";
		expect(getFromProcessSafely<string>(stringValidator, "probeKey")).toBe("from-env");
	});

	test(`QUIRK: an empty argv pair \`probeKey=""\` parses to a null value and is skipped as falsy`, () => {
		injectArg("probeKey", "");
		expect(getFromProcessSafely(stringValidator, "probeKey")).toBeUndefined();
	});

	test(`getFromProcessSafely(stringValidator, "missingKey", "probeKey") walks keys in order and returns the \`probeKey="fallback"\` match`, () => {
		injectArg("probeKey", "fallback");
		expect(getFromProcessSafely<string>(stringValidator, "missingKey", "probeKey")).toBe("fallback");
	});

	test(`getFromProcessSafely rejects values failing the validator: numberValidator("abc") never returned`, () => {
		const numberValidator = (value: unknown): value is string => typeof(value) === "string" && /^\d+$/.test(value);
		injectArg("probeKey", "abc");
		expect(getFromProcessSafely(numberValidator, "probeKey")).toBeUndefined();
	});

});

describe("getFromProcess", () => {

	test(`getFromProcess(stringValidator, "missingKey") throws "Environment Variable Missing: missingKey"`, () => {
		expect(() => getFromProcess(stringValidator, "missingKey")).toThrow("Environment Variable Missing: missingKey");
	});

	test(`getFromProcess(stringValidator, "missingOne", "missingTwo") lists every tried key in order: "Environment Variable Missing: missingOne,missingTwo"`, () => {
		expect(() => getFromProcess(stringValidator, "missingOne", "missingTwo")).toThrow("Environment Variable Missing: missingOne,missingTwo");
	});

	test(`getFromProcess(stringValidator, "probeKey") returns the injected \`probeKey="resolved"\``, () => {
		injectArg("probeKey", "resolved");
		expect(getFromProcess<string>(stringValidator, "probeKey")).toBe("resolved");
	});

	test(`getFromProcess(stringValidator, "missingKey", "probeKey") succeeds via the fallback key \`probeKey="fallback"\``, () => {
		injectArg("probeKey", "fallback");
		expect(getFromProcess<string>(stringValidator, "missingKey", "probeKey")).toBe("fallback");
	});

	test(`getFromProcess(stringValidator, "probeKey") dequotes the quoted pair \`probeKey="quoted value"\``, () => {
		injectArg("probeKey", `"quoted value"`);
		expect(getFromProcess<string>(stringValidator, "probeKey")).toBe("quoted value");
	});

});
