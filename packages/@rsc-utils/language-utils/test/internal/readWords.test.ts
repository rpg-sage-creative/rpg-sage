import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import * as readWordsModule from "../../build/internal/readWords.js";

// TYPING GAP: readWords is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { readWords } = readWordsModule as unknown as {
	readWords: (filePath: string | undefined, orFileName: string) => string[];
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

describe("readWords", () => {

	test(`readWords splits on newlines and trims each word`, () => {
		const filePath = join(dir, "words.txt");
		writeFileSync(filePath, "a\n and \nof\nthe"); // no trailing newline — the pin below covers that case
		expect(readWords(filePath, "words.txt")).toStrictEqual(["a", "and", "of", "the"]);
	});

	test(`a trailing newline is dropped — "a\\nb\\nc\\n" reads as ["a","b","c"] with no phantom "" word`, () => {
		const filePath = join(dir, "trailing-newline.txt");
		writeFileSync(filePath, "a\nb\nc\n"); // the newline an editor would add automatically
		expect(readWords(filePath, "trailing-newline.txt")).toStrictEqual(["a", "b", "c"]);
	});

	test(`blank and whitespace-only lines are dropped — "a\\n \\nb" reads as ["a","b"]`, () => {
		const filePath = join(dir, "blank-lines.txt");
		writeFileSync(filePath, "a\n \nb");
		expect(readWords(filePath, "blank-lines.txt")).toStrictEqual(["a", "b"]);
	});

	test(`the "//" comment marker is honored — a comment line never becomes a word`, () => {
		const filePath = join(dir, "comment.txt");
		writeFileSync(filePath, "// a\na\nand");
		expect(readWords(filePath, "comment.txt")).toStrictEqual(["a", "and"]);
	});

	test(`the bundled noiseUS fixture loads exactly four words`, () => {
		expect(readWords(resolvePath("./data/noiseUS.txt"), "noiseUS.txt")).toStrictEqual(["a", "and", "of", "the"]);
	});

	test(`a missing file returns [] — the orFileName fallback misses from this cwd`, () => {
		expect(readWords(join(dir, "does-not-exist.txt"), "does-not-exist.txt")).toStrictEqual([]);
	});

});
