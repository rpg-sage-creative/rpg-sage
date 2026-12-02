import { describe, expect, test } from "vitest";
import { redactMdLinks } from "../../build/index.js";

describe("redact", () => {
	describe("redactMdLinks", () => {

		describe("empties and passthroughs", () => {

			test(`null is returned as-is`, () => {
				expect(redactMdLinks(null)).toBeNull();
			});

			test(`undefined is returned as-is`, () => {
				expect(redactMdLinks(undefined)).toBeUndefined();
			});

			test(`empty string is returned as-is even with options (the !content guard runs first)`, () => {
				expect(redactMdLinks("")).toBe("");
				expect(redactMdLinks("", "&")).toBe("");
				expect(redactMdLinks("", { char:"&", complete:true })).toBe("");
			});

			test(`text without links is returned as-is, with any options`, () => {
				expect(redactMdLinks("nothing")).toBe("nothing");
				expect(redactMdLinks("nothing", "&")).toBe("nothing");
				expect(redactMdLinks("nothing", { complete:true })).toBe("nothing");
				expect(redactMdLinks("nothing", { char:"&", complete:true })).toBe("nothing");
			});

			test(`a link with a non-http(s)/ftp url is not matched: "[link](invalid_url)" stays intact`, () => {
				expect(redactMdLinks("[link](invalid_url)")).toBe("[link](invalid_url)");
			});

			test(`explicit undefined/empty options behave exactly like the defaults`, () => {
				const input = `[link](http://rpgsage.app)`;
				expect(redactMdLinks(input, undefined)).toBe("[****](******************)");
				expect(redactMdLinks(input, {})).toBe("[****](******************)");
			});

		});

		describe("plain urls", () => {

			test(`label and url redact to equal-length runs: [link](http://rpgsage.app) becomes [****](18 stars)`, () => {
				expect(redactMdLinks("[link](http://rpgsage.app)")).toBe("[****](******************)");
			});

			test(`labelChar/urlChar color the two sides differently`, () => {
				expect(redactMdLinks("[link](http://rpgsage.app)", { labelChar:"l", urlChar:"u" })).toBe("[llll](uuuuuuuuuuuuuuuuuu)");
			});

			test(`complete:true redacts the brackets and parens too (punctuationChar defaults to char)` , () => {
				expect(redactMdLinks("[link](http://rpgsage.app)", { char:"&", complete:true, labelChar:"l", urlChar:"u" })).toBe("&llll&&uuuuuuuuuuuuuuuuuu&");
			});

		});

		describe("angle-escaped urls", () => {

			test(`the <url> form keeps its angle brackets: [link](<http://rpgsage.app>)`, () => {
				expect(redactMdLinks("[link](<http://rpgsage.app>)")).toBe("[****](<******************>)");
			});

			test(`escaped-url form with char "&"`, () => {
				expect(redactMdLinks("[link](<http://rpgsage.app>)", "&")).toBe("[&&&&](<&&&&&&&&&&&&&&&&&&>)");
			});

			test(`escaped-url form complete:true flattens brackets, parens and angles (28 chars)`, () => {
				expect(redactMdLinks("[link](<http://rpgsage.app>)", { complete:true })).toBe("****************************");
			});

			test(`escaped-url form char "&" complete:true`, () => {
				expect(redactMdLinks("[link](<http://rpgsage.app>)", { char:"&", complete:true })).toBe("&&&&&&&&&&&&&&&&&&&&&&&&&&&&");
			});

		});

		describe("multiple links", () => {

			test(`two long d20/aonprd links redact independently across the newline`, () => {
				const input = `[Here is d20's list of additional deities](https://www.d20pfsrd.com/classes/core-classes/cleric/domains)\n[Here is the list of first-party domains, mapped to the first-party gods which have them](https://www.aonprd.com/ClericDomains.aspx)`;
				const expected =                           `[****************************************](************************************************************)\n[***************************************************************************************](*****************************************)`;
				expect(redactMdLinks(input)).toBe(expected);
			});

			test(`the same two links with complete:true flatten every punctuation char`, () => {
				const input = `[Here is d20's list of additional deities](https://www.d20pfsrd.com/classes/core-classes/cleric/domains)\n[Here is the list of first-party domains, mapped to the first-party gods which have them](https://www.aonprd.com/ClericDomains.aspx)`;
				const expected = `********************************************************************************************************\n************************************************************************************************************************************`;
				expect(redactMdLinks(input, { complete:true })).toBe(expected);
			});

		});

		describe("forEach/map callbacks", () => {

			test(`works as a map callback; the index and array args are ignored`, () => {
				expect(["[link](http://rpgsage.app)"].map(redactMdLinks)).toStrictEqual(["[****](******************)"]);
			});

			test(`works as a forEach callback without throwing`, () => {
				expect(() => ["[link](http://rpgsage.app)"].forEach(redactMdLinks)).not.toThrow();
			});

		});

	});
});
