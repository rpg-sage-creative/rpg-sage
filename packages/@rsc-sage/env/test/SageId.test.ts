import { afterEach, describe, expect, test } from "vitest";
import { getSageId, isSageId } from "../build/index.js";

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

describe("getSageId", () => {

	test(`getSageId() delegates to getId("bot") and throws "Environment Variable Missing: botId" when unset`, () => {
		expect(getSageId).toThrow("Environment Variable Missing: botId");
	});

	test(`QUIRK: isSageId(undefined) throws instead of returning false — getSageId() (→getId("bot")) blows up before the comparison when botId is unset`, () => {
		expect(() => isSageId(undefined)).toThrow("Environment Variable Missing: botId");
	});

	test(`getSageId() resolves the injected \`botId="653643416311169044"\` snowflake`, () => {
		injectArg("botId", "653643416311169044");
		expect(getSageId()).toBe("653643416311169044");
	});

	test(`isSageId("653643416311169044") === true for the matching snowflake`, () => {
		injectArg("botId", "653643416311169044");
		expect(isSageId("653643416311169044")).toBe(true);
	});

	test(`isSageId("123456789012345678") === false for a non-matching snowflake`, () => {
		injectArg("botId", "653643416311169044");
		expect(isSageId("123456789012345678")).toBe(false);
	});

	test(`isSageId(undefined) === false once botId is cached — the type guard narrows Optional<string>`, () => {
		injectArg("botId", "653643416311169044");
		expect(isSageId(undefined)).toBe(false);
	});

});
