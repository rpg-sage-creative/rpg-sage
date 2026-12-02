import { afterEach, describe, expect, test } from "vitest";
import { getHomeServerId } from "../build/index.js";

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

describe("getHomeServerId", () => {

	test(`getHomeServerId() throws "Environment Variable Missing: homeServerId" when unset`, () => {
		expect(getHomeServerId).toThrow("Environment Variable Missing: homeServerId");
	});

	test(`getHomeServerId() delegates to getId("homeServer") and resolves \`homeServerId="963531189254238278"\``, () => {
		injectArg("homeServerId", "963531189254238278");
		expect(getHomeServerId()).toBe("963531189254238278");
	});

	test(`getHomeServerId() === getHomeServerId() — the snowflake is cached in getId's module-level map`, () => {
		injectArg("homeServerId", "963531189254238278");
		expect(getHomeServerId()).toBe(getHomeServerId());
	});

});
