import { afterEach, describe, expect, test, vi } from "vitest";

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

/**
 * getSnsClientConfig caches its first resolution in a module-level `_snsClientConfig`,
 * so each scenario needs a fresh module registry (vi.resetModules) plus injection BEFORE the call.
 */
async function resolveSns(): Promise<unknown> {
	vi.resetModules();
	const env = await import("../build/index.js");
	return env.getSnsClientConfig();
}

describe("getSnsClientConfig", () => {

	test(`getSnsClientConfig() === undefined when none of the four sns keys resolve`, async () => {
		expect(await resolveSns()).toBeUndefined();
	});

	test(`getSnsClientConfig() === undefined when only three of the four keys resolve (topicArn missing)`, async () => {
		injectArg("snsAccessKeyId", "AK");
		injectArg("snsRegion", "us-west-2");
		injectArg("snsSecretAccessKey", "SK");
		expect(await resolveSns()).toBeUndefined();
	});

	test(`getSnsClientConfig() resolves all four keys into { accessKeyId, region, secretAccessKey, topicArn, valid:true }`, async () => {
		injectArg("snsAccessKeyId", "AK");
		injectArg("snsRegion", "us-west-2");
		injectArg("snsSecretAccessKey", "SK");
		injectArg("snsTopicArn", "arn:aws:sns:us-west-2:123:topic");
		expect(await resolveSns()).toStrictEqual({
			accessKeyId:"AK",
			region:"us-west-2",
			secretAccessKey:"SK",
			topicArn:"arn:aws:sns:us-west-2:123:topic",
			valid:true,
		});
	});

	test(`getSnsClientConfig() === undefined for a region outside the allow-list \`snsRegion="mars-1"\` — the docstring's "Region is limited to" promise is enforced by aws-utils' isAwsRegion, not by env itself`, async () => {
		injectArg("snsAccessKeyId", "AK");
		injectArg("snsRegion", "mars-1");
		injectArg("snsSecretAccessKey", "SK");
		injectArg("snsTopicArn", "arn:x");
		expect(await resolveSns()).toBeUndefined();
	});

	test(`DESIGN: the config is cached on first use and immutable — a partial scan caches valid:false, so injecting \`snsTopicArn="arn:x"\` afterwards still yields undefined until restart`, async () => {
		injectArg("snsAccessKeyId", "AK");
		injectArg("snsRegion", "us-west-2");
		injectArg("snsSecretAccessKey", "SK");

		vi.resetModules();
		const env = await import("../build/index.js");
		expect(env.getSnsClientConfig()).toBeUndefined();

		injectArg("snsTopicArn", "arn:x");
		expect(env.getSnsClientConfig()).toBeUndefined();
	});

});
