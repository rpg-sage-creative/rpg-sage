import { afterEach, describe, expect, test } from "vitest";
import { getId } from "../build/index.js";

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

describe("getId", () => {

	test(`getId("missing") throws "Environment Variable Missing: missingId"`, () => {
		expect(() => getId("missing")).toThrow("Environment Variable Missing: missingId");
	});

	test(`getId("missing") throws again on repeat — a throwing getter never caches, so the strict path re-resolves every call`, () => {
		expect(() => getId("missing")).toThrow("Environment Variable Missing: missingId");
		expect(() => getId("missing")).toThrow("Environment Variable Missing: missingId");
	});

	test(`getId("missing", true) === undefined when the \`missingId\` key is absent`, () => {
		expect(getId("missing", true)).toBeUndefined();
	});

	test(`DESIGN: the first resolution wins regardless of caller mode — getId("once", true) caches undefined, so a later strict getId("once") returns the cached value even after \`onceId\` is injected; changing it means restarting with new config`, () => {
		expect(getId("once", true)).toBeUndefined();
		injectArg("onceId", "123456789012345678");
		expect(getId("once")).toBeUndefined();
	});

	test(`getId("bot") resolves the injected \`botId="123456789012345678"\` snowflake`, () => {
		injectArg("botId", "123456789012345678");
		expect(getId("bot")).toBe("123456789012345678");
	});

	test(`getId("bot") === getId("bot") — the resolved snowflake is cached at module level`, () => {
		injectArg("botId", "123456789012345678");
		expect(getId("bot")).toBe(getId("bot"));
	});

	test(`getId("short") throws when the snowflake validator rejects a 3-digit value \`shortId="123"\``, () => {
		injectArg("shortId", "123");
		expect(() => getId("short")).toThrow("Environment Variable Missing: shortId");
	});

	test(`getId("nil") throws when the snowflake validator rejects all-zeros \`nilId="0000000000000000"\``, () => {
		injectArg("nilId", "0000000000000000");
		expect(() => getId("nil")).toThrow("Environment Variable Missing: nilId");
	});

	test(`getId("sixteen") accepts the shortest valid snowflake \`sixteenId="1000000000000000"\` (16 digits, non-nil)`, () => {
		injectArg("sixteenId", "1000000000000000");
		expect(getId("sixteen")).toBe("1000000000000000");
	});

});
