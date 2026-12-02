import { describe, expect, test } from "vitest";
import { redactKeyValuePairs } from "../../build/index.js";

describe("redact", () => {
	describe("redactKeyValuePairs", () => {

		describe("empties and passthroughs", () => {

			test(`null is returned as-is`, () => {
				expect(redactKeyValuePairs(null)).toBeNull();
			});

			test(`undefined is returned as-is`, () => {
				expect(redactKeyValuePairs(undefined)).toBeUndefined();
			});

			test(`empty string is returned as-is even with options (the !content guard runs first)`, () => {
				expect(redactKeyValuePairs("")).toBe("");
				expect(redactKeyValuePairs("", "&")).toBe("");
				expect(redactKeyValuePairs("", { char:"&", complete:true })).toBe("");
			});

			test(`text without key/value pairs is returned as-is, with any options`, () => {
				expect(redactKeyValuePairs("nothing")).toBe("nothing");
				expect(redactKeyValuePairs("nothing", "&")).toBe("nothing");
				expect(redactKeyValuePairs("nothing", { complete:true })).toBe("nothing");
				expect(redactKeyValuePairs("nothing", { char:"&", complete:true })).toBe("nothing");
			});

			test(`a markdown link with an invalid url is not a key/value pair`, () => {
				expect(redactKeyValuePairs("[link](invalid_url)")).toBe("[link](invalid_url)");
			});

			test(`explicit undefined/empty options behave exactly like the defaults`, () => {
				const input = `[macro arg="value"]`;
				expect(redactKeyValuePairs(input, undefined)).toBe(`[macro ***="*****"]`);
				expect(redactKeyValuePairs(input, {})).toBe(`[macro ***="*****"]`);
			});

		});

		describe("quoted values", () => {

			test(`the value is redacted but the =" and quotes stay: [macro arg="value"] becomes [macro ***="*****"]`, () => {
				expect(redactKeyValuePairs(`[macro arg="value"]`)).toBe(`[macro ***="*****"]`);
			});

			test(`keyChar/valueChar color the two sides differently: k for key, v for value`, () => {
				expect(redactKeyValuePairs(`[macro arg="value"]`, { keyChar:"k", valueChar:"v" })).toBe(`[macro kkk="vvvvv"]`);
			});

			test(`complete:true turns = and the quotes into punctuation chars too (punctuationChar defaults to char)`, () => {
				expect(redactKeyValuePairs(`[macro arg="value"]`, { char:"*", keyChar:"k", valueChar:"v", complete:true })).toBe(`[macro kkk**vvvvv*]`);
			});

		});

		describe("piped values", () => {

			test(`||piped|| values redact whole: [macro arg=||piped||] becomes [macro ***=*********]`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped||]`)).toBe(`[macro ***=*********]`);
			});

			test(`piped value with char "&"`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped||]`, "&")).toBe(`[macro &&&=&&&&&&&&&]`);
			});

			test(`piped value complete:true (3+1+9 = 13 chars)`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped||]`, { complete:true })).toBe(`[macro *************]`);
			});

			test(`piped value char "&" complete:true`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped||]`, { char:"&", complete:true })).toBe(`[macro &&&&&&&&&&&&&]`);
			});

			test(`piped value with spaces keeps its length: [macro arg=||piped content||]`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped content||]`)).toBe(`[macro ***=*****************]`);
			});

			test(`spaced piped value with char "&"`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped content||]`, "&")).toBe(`[macro &&&=&&&&&&&&&&&&&&&&&]`);
			});

			test(`spaced piped value complete:true (3+1+17 = 21 chars)`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped content||]`, { complete:true })).toBe(`[macro *********************]`);
			});

			test(`spaced piped value char "&" complete:true`, () => {
				expect(redactKeyValuePairs(`[macro arg=||piped content||]`, { char:"&", complete:true })).toBe(`[macro &&&&&&&&&&&&&&&&&&&&&]`);
			});

		});

		describe("multiple pairs per call", () => {

			test(`extra bare tokens redact too: [macro arg="value" a=c b=d] becomes [macro ***="*****" *=* *=*]`, () => {
				expect(redactKeyValuePairs(`[macro arg="value" a=c b=d]`)).toBe(`[macro ***="*****" *=* *=*]`);
			});

			test(`multi-pair with char "&"`, () => {
				expect(redactKeyValuePairs(`[macro arg="value" a=c b=d]`, "&")).toBe(`[macro &&&="&&&&&" &=& &=&]`);
			});

			test(`multi-pair complete:true flattens quotes and equals into the runs`, () => {
				expect(redactKeyValuePairs(`[macro arg="value" a=c b=d]`, { complete:true })).toBe(`[macro *********** *** ***]`);
			});

			test(`multi-pair char "&" complete:true`, () => {
				expect(redactKeyValuePairs(`[macro arg="value" a=c b=d]`, { char:"&", complete:true })).toBe(`[macro &&&&&&&&&&& &&& &&&]`);
			});

			test(`dotted/dashed/naked keys all match: ' a="b" c.d="e" f-g="hi.j" naked=true '`, () => {
				expect(redactKeyValuePairs(` a="b" c.d="e" f-g="hi.j" naked=true `)).toBe(` *="*" ***="*" ***="****" *****=**** `);
			});

			test(`mixed-keys line with char "&"`, () => {
				expect(redactKeyValuePairs(` a="b" c.d="e" f-g="hi.j" naked=true `, "&")).toBe(` &="&" &&&="&" &&&="&&&&" &&&&&=&&&& `);
			});

			test(`mixed-keys line complete:true`, () => {
				expect(redactKeyValuePairs(` a="b" c.d="e" f-g="hi.j" naked=true `, { complete:true })).toBe(` ***** ******* ********** ********** `);
			});

			test(`mixed-keys line char "&" complete:true`, () => {
				expect(redactKeyValuePairs(` a="b" c.d="e" f-g="hi.j" naked=true `, { char:"&", complete:true })).toBe(` &&&&& &&&&&&& &&&&&&&&&& &&&&&&&&&& `);
			});

		});

		describe("urls are not pairs", () => {

			test(`a bare tenor url with dashes and digits is untouched`, () => {
				expect(redactKeyValuePairs("https://tenor.com/view/austin-powers-gif-5090756650443962254")).toBe("https://tenor.com/view/austin-powers-gif-5090756650443962254");
			});

		});

		describe("forEach/map callbacks", () => {

			test(`works as a map callback; the index and array args are ignored`, () => {
				expect(["[macro arg=\"value\"]"].map(redactKeyValuePairs)).toStrictEqual(["[macro ***=\"*****\"]"]);
			});

			test(`works as a forEach callback without throwing`, () => {
				expect(() => ["[macro arg=\"value\"]"].forEach(redactKeyValuePairs)).not.toThrow();
			});

		});

	});
});
