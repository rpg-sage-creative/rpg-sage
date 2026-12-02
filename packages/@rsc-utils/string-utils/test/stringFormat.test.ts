import { describe, expect, test } from "vitest";
import { stringFormat } from "../build/index.js";

describe("stringFormat", () => {

	describe("no substitutions", () => {

		test(`a template with no keys is returned as-is`, () => {
			expect(stringFormat("nothing to sub")).toBe("nothing to sub");
		});

	});

	describe("indexed args #{n}", () => {

		test(`stringFormat("#{0} to sub", "one") === "one to sub"`, () => {
			expect(stringFormat("#{0} to sub", "one")).toBe("one to sub");
		});

		test(`indices fill independently: stringFormat("#{0} to #{1}", "one", "sub") === "one to sub"`, () => {
			expect(stringFormat("#{0} to #{1}", "one", "sub")).toBe("one to sub");
		});

		test(`indices resolve by position, not order of appearance: stringFormat("#{0} #{2} #{1}", "one", "sub", "to") === "one to sub"`, () => {
			expect(stringFormat("#{0} #{2} #{1}", "one", "sub", "to")).toBe("one to sub");
		});

		test(`a repeated key keeps the first resolution: stringFormat("#{0} #{0}", "one", "two") === "one one" (pairs-cache quirk)`, () => {
			expect(stringFormat("#{0} #{0}", "one", "two")).toBe("one one");
		});

		test(`falsy values still substitute: stringFormat("#{1}", "a", false) === "false"`, () => {
			// TYPING GAP: explicit generic because mixed arg types do not union-infer through the emitted <T>(...args:T[]) signature.
			expect(stringFormat<string | boolean>("#{1}", "a", false)).toBe("false");
		});

	});

	describe("named args ${name}", () => {

		test(`stringFormat("\${one} to sub", { one:"one" }) === "one to sub"`, () => {
			expect(stringFormat("${one} to sub", { one:"one" })).toBe("one to sub");
		});

		test(`multiple named args across objects: stringFormat("\${one} to \${sub}", {one}, {sub}) === "one to sub"`, () => {
			expect(stringFormat("${one} to ${sub}", { one:"one" }, { sub:"sub" })).toBe("one to sub");
		});

		test(`named and indexed args mix: stringFormat("\${one} #{2} \${sub}", {one}, {sub}, "to") === "one to sub"`, () => {
			// TYPING GAP: explicit generic because mixed arg types do not union-infer through the emitted <T>(...args:T[]) signature.
			expect(stringFormat<{ one:string } | { sub:string } | string>("${one} #{2} ${sub}", { one:"one" }, { sub:"sub" }, "to")).toBe("one to sub");
		});

		test(`falsy values still substitute: stringFormat("\${n}", { n:0 }) === "0"`, () => {
			expect(stringFormat("${n}", { n:0 })).toBe("0");
		});

		test(`an explicit null value leaves the token in place (String(value ?? keyMatch) quirk)`, () => {
			expect(stringFormat("${n}", { n:null })).toBe("${n}");
		});

	});

	describe("dot-notation paths", () => {

		test(`a path is found across args: stringFormat("\${one} \${one.to} sub", { one:"one" }, { one:{ to:"to" } }) === "one to sub"`, () => {
			expect(stringFormat("${one} ${one.to} sub", { one:"one" }, { one:{ to:"to" } })).toBe("one to sub");
		});

		test(`deeper paths resolve too: stringFormat("\${one} \${one.to} \${one.to.sub}", ...3 args) === "one to sub"`, () => {
			expect(stringFormat("${one} ${one.to} ${one.to.sub}", { one:"one" }, { one:{ to:"to" } }, { one:{ to:{ sub:"sub" } } })).toBe("one to sub");
		});

		test(`a path that does not fully resolve leaves the token: stringFormat("\${a.b.c}", { a:{ b:1 } }) === "\${a.b.c}"`, () => {
			expect(stringFormat("${a.b.c}", { a:{ b:1 } })).toBe("${a.b.c}");
		});

		test(`an object that resolves to an object stringifies as "[object Object]"`, () => {
			expect(stringFormat("${one} ${one.to} sub", { one:"one" }, { one:{ to:{ to:"to" } } })).toBe("one [object Object] sub");
		});

	});

	describe("missing args leave tokens", () => {

		test(`stringFormat("#{0} to sub") === "#{0} to sub"`, () => {
			expect(stringFormat("#{0} to sub")).toBe("#{0} to sub");
		});

		test(`stringFormat("#{0} to #{1}", "one") === "one to #{1}"`, () => {
			expect(stringFormat("#{0} to #{1}", "one")).toBe("one to #{1}");
		});

		test(`stringFormat("#{0} #{2} #{1}", "one", "sub") === "one #{2} sub"`, () => {
			expect(stringFormat("#{0} #{2} #{1}", "one", "sub")).toBe("one #{2} sub");
		});

	});

});
