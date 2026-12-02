import * as parseAttributesModule from "../../build/markdown/parseAttributes.js";
import { describe, expect, test } from "vitest";

// TYPING GAP: parseAttributes is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { parseAttributes } = parseAttributesModule as unknown as {
	parseAttributes: (attributesString?: string | null) => Map<string, string>;
};

describe("internal", () => {
	describe("parseAttributes", () => {

		test(`parses key="value" pairs into a Map, values may contain spaces`, () => {
			expect([...parseAttributes(' href="x" title="a b" ').entries()]).toStrictEqual([["href","x"], ["title","a b"]]);
		});

		test(`undefined returns an empty Map`, () => {
			expect(parseAttributes(undefined).size).toBe(0);
		});

		test(`single-quoted values are not matched (double quotes only)`, () => {
			expect(parseAttributes("href='x'").size).toBe(0);
		});

	});
});
