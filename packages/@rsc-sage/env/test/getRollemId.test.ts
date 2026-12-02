import { afterEach, describe, expect, test } from "vitest";
import { getRollemId } from "../build/index.js";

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

describe("getRollemId", () => {

	test(`getRollemId() throws "Environment Variable Missing: rollemId" when unset`, () => {
		expect(getRollemId).toThrow("Environment Variable Missing: rollemId");
	});

	test(`getRollemId() delegates to getId("rollem") and resolves \`rollemId="240732567744151553"\``, () => {
		injectArg("rollemId", "240732567744151553");
		expect(getRollemId()).toBe("240732567744151553");
	});

	test(`getRollemId() === getRollemId() — the snowflake is cached in getId's module-level map`, () => {
		injectArg("rollemId", "240732567744151553");
		expect(getRollemId()).toBe(getRollemId());
	});

});
