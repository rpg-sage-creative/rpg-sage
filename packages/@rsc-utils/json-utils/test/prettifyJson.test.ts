import { describe, expect, test } from "vitest";
import { encodeJson, prettifyJson } from "../build/index.js";

describe("prettifyJson", () => {

	// pretty by default: tab-indented, no inlining without maxLineLength

	test("prettifyJson indents with tabs by default", () => {
		expect(prettifyJson({ a:1 })).toBe('{\n\t"a": 1\n}');
	});

	// JSON.stringify(undefined) returns undefined instead of a string — the guard must not .replace on it
	// regression (fixed 2026-11-19): maxLineLength > 0 used to crash calling .replace on JSON.stringify's undefined result

	test("prettifyJson(undefined) with maxLineLength returns undefined instead of throwing", () => {
		expect(prettifyJson(undefined, { maxLineLength:80 })).toBeUndefined();
	});

	// functions and symbols at the root also stringify to undefined
	test("prettifyJson(function) at the root with maxLineLength returns undefined instead of throwing", () => {
		expect(() => prettifyJson(() => {}, { maxLineLength:80 })).not.toThrow();
		expect(prettifyJson(() => {}, { maxLineLength:80 })).toBeUndefined();
	});

	test("prettifyJson(symbol) at the root with maxLineLength returns undefined instead of throwing", () => {
		expect(prettifyJson(Symbol("s"), { maxLineLength:80 })).toBeUndefined();
	});

	// a replacer that drops the root value makes JSON.stringify return undefined for it too
	test("prettifyJson with a replacer that drops the root returns undefined instead of throwing", () => {
		expect(prettifyJson({ a:1 }, { maxLineLength:80, encoder:"encodeJson", encodeOptions:{ replacer:() => undefined } })).toBeUndefined();
	});

	// defined output must still be inline-processed when maxLineLength is given (the fix must not skip real values)
	test("prettifyJson still inlines defined output when maxLineLength is given", () => {
		expect(prettifyJson({ one:"One" }, { maxLineLength:250 })).toBe('{ "one": "One" }');
	});

	// maxLineLength inlining

	test("prettifyJson inlines a short object on one line with maxLineLength", () => {
		const object = { one:"One", two:2 };
		expect(prettifyJson(object, { maxLineLength:250 })).toBe('{ "one": "One", "two": 2 }');
	});

	test("prettifyJson inlines a short array but keeps the outer object multiline", () => {
		const object = { one:"One", two:[2, 3, 4] };
		expect(prettifyJson(object, { maxLineLength:250 })).toBe('{\n\t"one": "One",\n\t"two": [ 2, 3, 4 ]\n}');
	});

	test("prettifyJson inlines only the innermost short containers (nested braces stay multiline)", () => {
		const object = { one:"One", two:["2", { three:[3] }], four:"4" };
		expect(prettifyJson(object, { maxLineLength:250 })).toBe('{\n\t"one": "One",\n\t"two": [\n\t\t"2",\n\t\t{\n\t\t\t"three": [ 3 ]\n\t\t}\n\t],\n\t"four": "4"\n}');
	});

	// maxLineLength is clamped, not validated — a non-finite or negative value falls back to 0 (no inlining) instead of throwing

	test("prettifyJson clamps a negative maxLineLength to 0 without inlining or throwing", () => {
		expect(() => prettifyJson({ a:1 }, { maxLineLength:-5 })).not.toThrow();
		expect(prettifyJson({ a:1 }, { maxLineLength:-5 })).toBe('{\n\t"a": 1\n}');
	});

	test("prettifyJson treats a non-finite maxLineLength as 0 (no inlining)", () => {
		expect(prettifyJson({ a:1 }, { maxLineLength:NaN })).toBe('{\n\t"a": 1\n}');
		expect(prettifyJson({ a:1 }, { maxLineLength:Infinity })).toBe('{\n\t"a": 1\n}');
	});

	// a falsy space is forced to "\t", including an explicit 0; an explicit truthy space is honored
	test("prettifyJson overrides an explicit space=0 with a tab when maxLineLength is given", () => {
		expect(prettifyJson({ a:1 }, { maxLineLength:50, encoder:"encodeJson", encodeOptions:{ space:0 } })).toBe('{ "a": 1 }');
	});

	test("prettifyJson honors an explicit space for the multiline skeleton", () => {
		expect(prettifyJson({ one:"One", two:[2, 3, 4] }, { maxLineLength:250, encoder:"encodeJson", encodeOptions:{ space:2 } })).toBe('{\n  "one": "One",\n  "two": [ 2, 3, 4 ]\n}');
	});

	// the inline regexes also match brace/bracket pairs inside string values and collapse their whitespace
	test("prettifyJson collapses whitespace inside braces in string values (quirk)", () => {
		expect(prettifyJson({ a:"x{ y   z }w" }, { maxLineLength:80, encoder:"encodeJson", encodeOptions:{ space:2 } })).toBe('{\n  "a": "x{ y z }w"\n}');
	});

	test("prettifyJson collapses whitespace inside brackets in string values (quirk)", () => {
		expect(prettifyJson({ a:"p[ q   r ]s" }, { maxLineLength:80, encoder:"encodeJson", encodeOptions:{ space:2 } })).toBe('{\n  "a": "p[ q r ]s"\n}');
	});

	// options form: encoder picks the serializer, encodeOptions forwards replacer/space/preserve to it

	test("prettifyJson options form defaults to the encodeJson encoder", () => {
		const object = { b:1n, d:new Date("2020-06-01T12:34:56.789Z") };
		expect(prettifyJson(object, { encoder:"encodeJson", encodeOptions:{} })).toBe(encodeJson(object, { space:"\t" }));
	});

	test("prettifyJson options form with encoder stringify uses raw JSON.stringify", () => {
		// Date serializes as its ISO string and Map as {} — the encodeJson path would wrap both
		const object = { d:new Date("2020-06-01T12:34:56.789Z"), m:new Map([["k","v"]]) };
		expect(prettifyJson(object, { encoder:"stringify", encodeOptions:{} })).toBe(JSON.stringify(object, null, "\t"));
	});

	test("prettifyJson options form with encoder stringify but preserve given falls back to encodeJson", () => {
		const object = { d:new Date("2020-06-01T12:34:56.789Z"), m:new Map([["k","v"]]) };
		expect(prettifyJson(object, { encoder:"stringify", encodeOptions:{ preserve:{} } })).toBe(encodeJson(object, { space:"\t" }));
	});

	test("prettifyJson options form forwards encodeOptions replacer and space to the stringify encoder", () => {
		const object = { a:1, b:2 };
		expect(prettifyJson(object, { encoder:"stringify", encodeOptions:{ replacer:["a"], space:2 } })).toBe('{\n  "a": 1\n}');
	});

	test("prettifyJson options form with undefined root returns undefined instead of throwing", () => {
		expect(prettifyJson(undefined, { maxLineLength:80, encoder:"stringify", encodeOptions:{} })).toBeUndefined();
	});

	// options form: the options argument itself is optional, and every key within it is optional — omitting a key falls back to its default

	test("prettifyJson options argument is optional — omitting it matches an empty options object", () => {
		const object = { a:1, b:[1, 2] };
		expect(prettifyJson(object)).toBe(prettifyJson(object, {}));
	});

	test("prettifyJson empty options object produces the default tab-indented encodeJson output", () => {
		expect(prettifyJson({ a:1 }, {})).toBe('{\n\t"a": 1\n}');
	});

	test("prettifyJson maxLineLength alone matches fully-specified encoder and encodeOptions", () => {
		const object = { one:"One", two:[2, 3, 4] };
		expect(prettifyJson(object, { maxLineLength:250 })).toBe(prettifyJson(object, { maxLineLength:250, encoder:"encodeJson", encodeOptions:{} }));
	});

	test("prettifyJson encoder alone omits maxLineLength and encodeOptions", () => {
		const object = { d:new Date("2020-06-01T12:34:56.789Z") };
		expect(prettifyJson(object, { encoder:"stringify" })).toBe(JSON.stringify(object, null, "\t"));
	});

	test("prettifyJson encodeOptions alone omits maxLineLength and encoder", () => {
		const object = { a:1 };
		expect(prettifyJson(object, { encodeOptions:{ space:2 } })).toBe(prettifyJson(object, { encoder:"encodeJson", encodeOptions:{ space:2 } }));
	});

});