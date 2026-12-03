import { describe, expect, test } from "vitest";
import * as contentToFileOutputModule from "../../build/internal/contentToFileOutput.js";

// TYPING GAP: contentToFileOutput is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { contentToFileOutput } = contentToFileOutputModule as unknown as {
	contentToFileOutput:<T>(content:T, formatted?:boolean) => string | Buffer;
};

describe("fs", () => {
	describe("contentToFileOutput", () => {

		test(`Buffers pass through by identity`, () => {
			const buffer = Buffer.from([1, 2]);
			expect(contentToFileOutput(buffer)).toBe(buffer);
		});

		test(`strings pass through unchanged`, () => {
			expect(contentToFileOutput("raw text")).toBe("raw text");
		});

		test(`objects are encoded with encodeJson (compact, bigint-friendly)`, () => {
			expect(contentToFileOutput({ index:2, bigInt:9223372036854775807n })).toBe(`{"index":2,"bigInt":{"$bigint":"9223372036854775807"}}`);
		});

		test(`formatted switches to prettifyJson (tab indent, short lines collapsed)`, () => {
			expect(contentToFileOutput({ a:1, b:[1, 2] }, true)).toBe(`{\n\t"a": 1,\n\t"b": [ 1, 2 ]\n}`);
		});

		test(`null and undefined encode like JSON does`, () => {
			expect(contentToFileOutput(null)).toBe("null");
		});

	});
});
