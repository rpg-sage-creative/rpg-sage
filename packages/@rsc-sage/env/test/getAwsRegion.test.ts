import { afterEach, describe, expect, test } from "vitest";
import { getAwsRegion } from "../build/index.js";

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

describe("getAwsRegion", () => {

	test(`getAwsRegion("missingRegion") === undefined when the key is absent (safe getter only — no strict variant)`, () => {
		expect(getAwsRegion("missingRegion")).toBeUndefined();
	});

	test(`DESIGN: getAwsRegion does not cache itself ("Should be cached by calling function") — re-injecting \`probeRegion\` changes each result (all four allowed regions resolve)`, () => {
		for (const region of ["us-west-1", "us-west-2", "us-east-1", "us-east-2"] as const) {
			injectArg("probeRegion", region);
			expect(getAwsRegion("probeRegion")).toBe(region);
		}
	});

	test(`getAwsRegion("badRegion") === undefined for a value outside the allow-list \`badRegion="not-a-region"\``, () => {
		injectArg("badRegion", "not-a-region");
		expect(getAwsRegion("badRegion")).toBeUndefined();
	});

	test(`getAwsRegion("emptyRegion") === undefined for an empty pair \`emptyRegion=""\` (null value is skipped as falsy)`, () => {
		injectArg("emptyRegion", "");
		expect(getAwsRegion("emptyRegion")).toBeUndefined();
	});

	test(`getAwsRegion resolves from process.env too: process.env.probeEnvRegion="us-east-2"`, () => {
		process.env.probeEnvRegion = "us-east-2";
		expect(getAwsRegion("probeEnvRegion")).toBe("us-east-2");
		delete process.env.probeEnvRegion;
	});

});
