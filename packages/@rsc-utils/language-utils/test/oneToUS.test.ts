import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { initializeUKtoUS, oneToUS } from "../build/index.js";

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

describe("oneToUS", () => {

	test(`oneToUS("colour") passes the term through before ukToUS is initialized`, () => {
		expect(oneToUS("colour")).toBe("colour");
	});

	test(`oneToUS converts after initializeUKtoUS loads the data file`, () => {
		expect(initializeUKtoUS(resolvePath("./data/ukToUS.txt"))).toBe(1716);
		expect(oneToUS("colour")).toBe("color");
	});

	test(`oneToUS returns unmapped words unchanged — oneToUS("water") is "water"`, () => {
		expect(oneToUS("water")).toBe("water");
	});

	test(`oneToUS("") returns "" — the empty string is falsy-guarded to passthrough`, () => {
		expect(oneToUS("")).toBe("");
	});

});
