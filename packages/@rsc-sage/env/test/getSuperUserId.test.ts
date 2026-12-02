import { afterEach, describe, expect, test } from "vitest";
import { getSuperUserId, isSuperUserId } from "../build/index.js";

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

describe("getSuperUserId", () => {

	test(`getSuperUserId() throws "Environment Variable Missing: superUserId" when unset`, () => {
		expect(getSuperUserId).toThrow("Environment Variable Missing: superUserId");
	});

	test(`QUIRK: isSuperUserId(undefined) throws when superUserId is unset — getSuperUserId() blows up before the comparison, so the JSDoc "Convenience for: getSuperUserId() === id" never reaches its false branch`, () => {
		expect(() => isSuperUserId(undefined)).toThrow("Environment Variable Missing: superUserId");
	});

	test(`getSuperUserId() resolves the injected \`superUserId="253330271678627841"\` snowflake`, () => {
		injectArg("superUserId", "253330271678627841");
		expect(getSuperUserId()).toBe("253330271678627841");
	});

	test(`isSuperUserId("253330271678627841") === true for the matching snowflake`, () => {
		injectArg("superUserId", "253330271678627841");
		expect(isSuperUserId("253330271678627841")).toBe(true);
	});

	test(`isSuperUserId("123456789012345678") === false for a non-matching snowflake`, () => {
		injectArg("superUserId", "253330271678627841");
		expect(isSuperUserId("123456789012345678")).toBe(false);
	});

	test(`isSuperUserId(undefined) === false once cached`, () => {
		injectArg("superUserId", "253330271678627841");
		expect(isSuperUserId(undefined)).toBe(false);
	});

});
