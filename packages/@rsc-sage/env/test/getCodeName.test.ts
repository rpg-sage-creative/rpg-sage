import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { getCodeName } from "../build/index.js";

const injectedKeys = new Set<string>();
const savedNodeEnv = process.env.NODE_ENV;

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
	process.env.NODE_ENV = savedNodeEnv;
});

describe("getCodeName", () => {

	test(`getCodeName() throws "Environment Variable Missing: codeName,NODE_ENV" when neither key resolves a valid code name`, () => {
		expect(getCodeName).toThrow("Environment Variable Missing: codeName,NODE_ENV");
	});

	test(`the NODE_ENV fallback only accepts raw code names — process.env.NODE_ENV="development" fails the ["dev","beta","stable"] validator and still throws`, () => {
		process.env.NODE_ENV = "development";
		expect(getCodeName).toThrow("Environment Variable Missing: codeName,NODE_ENV");
	});

	test(`getCodeName() accepts the NODE_ENV fallback when it carries a raw code name: process.env.NODE_ENV="dev" === "dev"`, () => {
		process.env.NODE_ENV = "dev";
		expect(getCodeName()).toBe("dev");
	});

	test(`DESIGN: values are cached on first use and immutable for the process lifetime — a later \`codeName="beta"\` pair cannot change the cached "dev"; changing it means restarting with new config`, () => {
		process.env.NODE_ENV = "dev";
		expect(getCodeName()).toBe("dev");
		injectArg("codeName", "beta");
		expect(getCodeName()).toBe("dev");
	});

	test(`DESIGN: resolution happens once — \`codeName="stable"\` loses to the module-level "dev" cache because config is fixed at first use`, () => {
		injectArg("codeName", "stable");
		expect(getCodeName()).toBe("dev");
	});

});
