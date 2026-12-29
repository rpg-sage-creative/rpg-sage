import { describe, expect, test } from "vitest";
import type { EncodeOptions } from "@rsc-utils/json-utils";
import * as contentToFileOutputModule from "../../build/internal/contentToFileOutput.js";

// TYPING GAP: contentToFileOutput is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { contentToFileOutput } = contentToFileOutputModule as unknown as {
	contentToFileOutput:<T>(content:T, options?: EncodeOptions & { prettify?: { maxLineLength?:number; } | boolean; }) => string | Buffer;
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

		test(`prettify:true pretty-prints with tabs but does not inline`, () => {
			expect(contentToFileOutput({ a:1, b:[1, 2] }, { prettify:true })).toBe(`{\n\t"a": 1,\n\t"b": [\n\t\t1,\n\t\t2\n\t]\n}`);
		});

		test(`prettify:{} behaves like prettify:true (pretty-print, no inlining)`, () => {
			expect(contentToFileOutput({ a:1 }, { prettify:{} })).toBe(`{\n\t"a": 1\n}`);
		});

		test(`prettify with a maxLineLength collapses short lines`, () => {
			expect(contentToFileOutput({ one:"One" }, { prettify:{ maxLineLength:250 } })).toBe('{ "one": "One" }');
		});

		test(`prettify with a non-positive maxLineLength pretty-prints without inlining`, () => {
			expect(contentToFileOutput({ a:1 }, { prettify:{ maxLineLength:0 } })).toBe(`{\n\t"a": 1\n}`);
		});

		test(`prettify forwards the encoder and encodeOptions`, () => {
			const date = new Date("2020-06-01T12:34:56.789Z");
			expect(contentToFileOutput({ d:date }, { prettify:true, encoder:"stringify" })).toBe(`{\n\t"d": "2020-06-01T12:34:56.789Z"\n}`);
			expect(contentToFileOutput({ a:1 }, { prettify:true, encodeOptions:{ space:2 } })).toBe(`{\n  "a": 1\n}`);
		});

		test(`options without prettify encode compactly`, () => {
			expect(contentToFileOutput({ a:1 }, {})).toBe('{"a":1}');
		});

		test(`encoder encodeJson (default) wraps Date losslessly`, () => {
			const date = new Date("2020-06-01T12:34:56.789Z");
			expect(contentToFileOutput({ d:date })).toBe(`{"d":{"$date":"2020-06-01T12:34:56.789Z"}}`);
		});

		test(`encoder stringify uses raw JSON.stringify (Date becomes an ISO string, no wrapper)`, () => {
			const date = new Date("2020-06-01T12:34:56.789Z");
			expect(contentToFileOutput({ d:date }, { encoder:"stringify" })).toBe(`{"d":"2020-06-01T12:34:56.789Z"}`);
		});

		test(`encodeOptions are forwarded (space)`, () => {
			expect(contentToFileOutput({ a:1 }, { encodeOptions:{ space:2 } })).toBe(`{\n  "a": 1\n}`);
		});

		test(`null and undefined encode like JSON does`, () => {
			expect(contentToFileOutput(null)).toBe("null");
		});

	});
});