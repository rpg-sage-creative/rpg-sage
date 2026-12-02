import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { getEnvironmentName } from "../build/index.js";

const injectedKeys = new Set<string>();

// the root `pnpm test` script injects `codeName=dev` after `--`; this file owns the key
beforeAll(() => {
	process.argv = process.argv.filter(arg => !arg.startsWith("codeName="));
});

function injectArg(key: string, value: string): void {
	process.argv = process.argv.filter(arg => !arg.startsWith(`${key}=`));
	process.argv.push(`${key}=${value}`);
	injectedKeys.add(key);
}

afterEach(() => {
	process.argv = process.argv.filter(arg => ![...injectedKeys].some(key => arg.startsWith(`${key}=`)));
	injectedKeys.clear();
});

describe("getEnvironmentName", () => {

	test(`getEnvironmentName() throws "Environment Variable Missing: codeName,NODE_ENV" when no code name resolves`, () => {
		expect(getEnvironmentName).toThrow("Environment Variable Missing: codeName,NODE_ENV");
	});

	test(`getEnvironmentName() derives "test" from the injected \`codeName="beta"\` pair`, () => {
		injectArg("codeName", "beta");
		expect(getEnvironmentName()).toBe("test");
	});

	test(`DESIGN: the derived name is cached on first use and immutable for the process lifetime — a later \`codeName="stable"\` pair cannot change the cached "test" without restarting with new config`, () => {
		injectArg("codeName", "stable");
		expect(getEnvironmentName()).toBe("test");
	});

});
