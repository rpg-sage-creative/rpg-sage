import { describe, expect, test } from "vitest";
import { DialogTypeOrAliasRegExp, getTypeOrAlias } from "../../build/dialog/getTypeOrAlias.js";

describe("DialogTypeOrAliasRegExp", () => {

	test("anchors a word/number alias between optional whitespace and a :: terminator", () => {
		expect(DialogTypeOrAliasRegExp.test("npc ::")).toBe(true);
	});

	test("rejects punctuation inside the alias", () => {
		expect(DialogTypeOrAliasRegExp.test("npc! ::")).toBe(false);
	});

	test("captures the alias in a named group", () => {
		expect(DialogTypeOrAliasRegExp.exec("Bob ::")?.groups?.alias).toBe("Bob");
	});

});

describe("getTypeOrAlias", () => {

	test("returns undefined for nil content", () => {
		expect(getTypeOrAlias(undefined)).toBeUndefined();
		expect(getTypeOrAlias("")).toBeUndefined();
	});

	test("returns undefined when there is no leading alias/type", () => {
		expect(getTypeOrAlias(":: npc ::")).toBeUndefined(); // a leading "::" is not an alias
		expect(getTypeOrAlias("no prefix")).toBeUndefined();
	});

	test("resolves a canonical type with its consumed length", () => {
		expect(getTypeOrAlias("npc ::")).toEqual({ type:"npc", alias:undefined, length:6 });
	});

	test("falls back to an alias when the token is not a known type", () => {
		expect(getTypeOrAlias("Bob ::")).toEqual({ type:undefined, alias:"Bob", length:6 });
	});

	test("DESIGN: leading whitespace is allowed and counted in the length", () => {
		expect(getTypeOrAlias("  pc   ::")).toEqual({ type:"pc", alias:undefined, length:9 });
	});

	test("returns undefined when punctuation breaks the alias charset", () => {
		expect(getTypeOrAlias("npc! ::")).toBeUndefined();
	});

	test("the length spans the matched token plus its :: terminator", () => {
		expect(getTypeOrAlias("hireling ::")?.length).toBe("hireling ::".length);
	});

});
