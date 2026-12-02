import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import * as readWordPairsModule from "../../build/internal/readWordPairs.js";

// TYPING GAP: readWordPairs is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { readWordPairs } = readWordPairsModule as unknown as {
	readWordPairs: (filePath: string | undefined, orFileName: string) => [string, string][];
};

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

let dir: string;

beforeAll(() => {
	dir = mkdtempSync(join(tmpdir(), "language-utils-"));
});

afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
});

describe("readWordPairs", () => {

	test(`readWordPairs splits on newlines and commas, trimming each side`, () => {
		const filePath = join(dir, "pairs.txt");
		writeFileSync(filePath, " colour , color \n armour , armor "); // no trailing newline — the pins below cover that case
		expect(readWordPairs(filePath, "pairs.txt")).toStrictEqual([["colour", "color"], ["armour", "armor"]]);
	});

	test(`the "//" comment marker is honored — a comment line parses to nothing`, () => {
		const filePath = join(dir, "comment.txt");
		writeFileSync(filePath, "// flyer / flier\tflier / flyer\ncolour,color");
		expect(readWordPairs(filePath, "comment.txt")).toStrictEqual([["colour", "color"]]);
	});

	test(`an indented comment line is honored too — leading whitespace never defeats the marker`, () => {
		const filePath = join(dir, "indented-comment.txt");
		writeFileSync(filePath, "\t// colour,color\ncolour,color");
		expect(readWordPairs(filePath, "indented-comment.txt")).toStrictEqual([["colour", "color"]]);
	});

	test(`a trailing newline is dropped — "colour,color\\n" parses one pair with no phantom [""]`, () => {
		const filePath = join(dir, "trailing-newline.txt");
		writeFileSync(filePath, "colour,color\n"); // the newline an editor would add automatically
		expect(readWordPairs(filePath, "trailing-newline.txt")).toStrictEqual([["colour", "color"]]);
	});

	test(`blank and whitespace-only lines are dropped — a blank line between pairs parses nothing`, () => {
		const filePath = join(dir, "blank-lines.txt");
		writeFileSync(filePath, "colour,color\n \narmour,armor");
		expect(readWordPairs(filePath, "blank-lines.txt")).toStrictEqual([["colour", "color"], ["armour", "armor"]]);
	});

	test(`the bundled ukToUS fixture parses 1716 pairs — the comment line is skipped and the first pair is ["accessorise","accessorize"]`, () => {
		const pairs = readWordPairs(resolvePath("./data/ukToUS.txt"), "ukToUS.txt");
		expect(pairs.length).toBe(1716);
		expect(pairs[0]).toStrictEqual(["accessorise", "accessorize"]);
	});

	test(`a missing file returns [] — the orFileName fallback misses from this cwd`, () => {
		expect(readWordPairs(join(dir, "does-not-exist.txt"), "does-not-exist.txt")).toStrictEqual([]);
	});

});
