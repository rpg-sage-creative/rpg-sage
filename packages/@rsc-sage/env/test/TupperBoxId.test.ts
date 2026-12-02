import { afterEach, describe, expect, test } from "vitest";
import { getTupperBoxId, isTupperBoxId } from "../build/index.js";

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

describe("getTupperBoxId", () => {

	test(`getTupperBoxId() delegates to getId("tupperBox") and throws "Environment Variable Missing: tupperBoxId" when unset`, () => {
		expect(getTupperBoxId).toThrow("Environment Variable Missing: tupperBoxId");
	});

	test(`QUIRK: isTupperBoxId(undefined) throws when tupperBoxId is unset — the JSDoc's "only made if getTupperBoxId() returns a value" false-branch is unreachable because getTupperBoxId() throws first`, () => {
		expect(() => isTupperBoxId(undefined)).toThrow("Environment Variable Missing: tupperBoxId");
	});

	test(`getTupperBoxId() resolves the injected \`tupperBoxId="431544605209788416"\` snowflake`, () => {
		injectArg("tupperBoxId", "431544605209788416");
		expect(getTupperBoxId()).toBe("431544605209788416");
	});

	test(`isTupperBoxId("431544605209788416") === true for the matching snowflake`, () => {
		injectArg("tupperBoxId", "431544605209788416");
		expect(isTupperBoxId("431544605209788416")).toBe(true);
	});

	test(`isTupperBoxId("123456789012345678") === false for a non-matching snowflake`, () => {
		injectArg("tupperBoxId", "431544605209788416");
		expect(isTupperBoxId("123456789012345678")).toBe(false);
	});

	test(`isTupperBoxId(undefined) === false once cached — the nil-id branch of the guard now applies`, () => {
		injectArg("tupperBoxId", "431544605209788416");
		expect(isTupperBoxId(undefined)).toBe(false);
	});

});
