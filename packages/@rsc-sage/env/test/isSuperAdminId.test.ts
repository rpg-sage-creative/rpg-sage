import { afterEach, describe, expect, test } from "vitest";
import { isSuperAdminId } from "../build/index.js";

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

describe("isSuperAdminId", () => {

	test(`isSuperAdminId(undefined) === false — the nil branch short-circuits before getIds is consulted`, () => {
		expect(isSuperAdminId(undefined)).toBe(false);
	});

	test(`isSuperAdminId("") === false — empty string is falsy`, () => {
		expect(isSuperAdminId("")).toBe(false);
	});

	test(`isSuperAdminId("123456789012345678") === true for a member of \`superAdminIds="123456789012345678,223456789012345678"\` (injected before the first getIds call)`, () => {
		injectArg("superAdminIds", "123456789012345678,223456789012345678");
		expect(isSuperAdminId("123456789012345678")).toBe(true);
	});

	test(`isSuperAdminId("323456789012345678") === false for a non-member of the cached list`, () => {
		injectArg("superAdminIds", "123456789012345678,223456789012345678");
		expect(isSuperAdminId("323456789012345678")).toBe(false);
	});

	test(`DESIGN: the membership list is cached on first use and immutable — re-injecting \`superAdminIds="323456789012345678"\` cannot evict the cached list; changing it means restarting with new config`, () => {
		injectArg("superAdminIds", "323456789012345678");
		expect(isSuperAdminId("123456789012345678")).toBe(true);
		expect(isSuperAdminId("323456789012345678")).toBe(false);
	});

});
