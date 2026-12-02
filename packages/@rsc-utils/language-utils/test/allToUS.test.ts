import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { allToUS, initializeUKtoUS } from "../build/index.js";

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

describe("allToUS", () => {

	test(`allToUS passes every term through before ukToUS is initialized`, () => {
		expect(allToUS(["colour", "armour", "water"])).toStrictEqual(["colour", "armour", "water"]);
	});

	test(`allToUS converts each mapped term after initialization — ["colour","armour","water"] becomes ["color","armor","water"]`, () => {
		expect(initializeUKtoUS(resolvePath("./data/ukToUS.txt"))).toBe(1716);
		expect(allToUS(["colour", "armour", "water"])).toStrictEqual(["color", "armor", "water"]);
	});

	test(`allToUS([]) returns []`, () => {
		expect(allToUS([])).toStrictEqual([]);
	});

});
