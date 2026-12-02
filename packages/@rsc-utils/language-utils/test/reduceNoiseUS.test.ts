import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { initializeNoiseUS, reduceNoiseUS } from "../build/index.js";

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

describe("reduceNoiseUS", () => {

	const words = "I am a boss of the water and sky".split(" ");
	const reduced = ["I", "am", "boss", "water", "sky"];

	test(`reduceNoiseUS keeps every word before the noise set is initialized`, () => {
		expect(reduceNoiseUS(words)).toStrictEqual(words);
	});

	test(`reduceNoiseUS drops "a", "and", "of", and "the" after initialization`, () => {
		expect(initializeNoiseUS(resolvePath("./data/noiseUS.txt"))).toBe(4);
		expect(reduceNoiseUS(words)).toStrictEqual(reduced);
	});

	test(`reduceNoiseUS(terms, additionalNoise) also drops the extra words — ["water"] filtered from the reduced list`, () => {
		expect(reduceNoiseUS(words, ["water"])).toStrictEqual(["I", "am", "boss", "sky"]);
	});

	test(`additionalNoise is matched case-sensitively — ["Water"] filters nothing`, () => {
		expect(reduceNoiseUS(words, ["Water"])).toStrictEqual(reduced);
	});

	test(`reduceNoiseUS([], ["water"]) returns []`, () => {
		expect(reduceNoiseUS([], ["water"])).toStrictEqual([]);
	});

	test(`an empty additionalNoise array filters nothing`, () => {
		expect(reduceNoiseUS(words, [])).toStrictEqual(reduced);
	});

});
