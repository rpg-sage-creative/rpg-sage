import { describe, expect, test } from "vitest";
import { redactContent } from "../../build/index.js";

describe("redact", () => {
	describe("redactContent", () => {

		describe("empties and passthroughs", () => {

			test(`null is returned as-is`, () => {
				expect(redactContent(null)).toBeNull();
			});

			test(`undefined is returned as-is`, () => {
				expect(redactContent(undefined)).toBeUndefined();
			});

			test(`empty string is returned as-is even with options (the !content guard runs first)`, () => {
				expect(redactContent("")).toBe("");
				expect(redactContent("", "&")).toBe("");
				expect(redactContent("", { char:"&", complete:true })).toBe("");
			});

			test(`text without anything redactable is returned as-is, with any options`, () => {
				expect(redactContent("nothing")).toBe("nothing");
				expect(redactContent("nothing", "&")).toBe("nothing");
				expect(redactContent("nothing", { complete:true })).toBe("nothing");
				expect(redactContent("nothing", { char:"&", complete:true })).toBe("nothing");
			});

			test(`a link with a non-http(s)/ftp url is not matched`, () => {
				expect(redactContent("[link](invalid_url)")).toBe("[link](invalid_url)");
			});

		});

		describe("combined suites (all three redactors at once)", () => {

			test(`every codeBlock, keyValuePair and mdLink sample from the per-function suites redacts in one pass`, () => {
				const input = "\nbefore `single` after\nbefore ``double`` after\nbefore ```triple``` after\n`one` and ``two`` and ```three``` and ```mixed `up` some```\n[macro arg=\"value\"]\n[macro arg=||piped||]\n[macro arg=||piped content||]\n[macro arg=\"value\" a=c b=d]\n a=\"b\" c.d=\"e\" f-g=\"hi.j\" naked=true \nhttps://tenor.com/view/austin-powers-gif-5090756650443962254\n[link](http://rpgsage.app)\n[link](<http://rpgsage.app>)\n[Here is d20's list of additional deities](https://www.d20pfsrd.com/classes/core-classes/cleric/domains)\n[Here is the list of first-party domains, mapped to the first-party gods which have them](https://www.aonprd.com/ClericDomains.aspx)";
				const expected = "\nbefore `******` after\nbefore ``******`` after\nbefore ```******``` after\n`***` and ``***`` and ```*****``` and ```***************```\n[macro ***=\"*****\"]\n[macro ***=*********]\n[macro ***=*****************]\n[macro ***=\"*****\" *=* *=*]\n *=\"*\" ***=\"*\" ***=\"****\" *****=**** \nhttps://tenor.com/view/austin-powers-gif-5090756650443962254\n[****](******************)\n[****](<******************>)\n[****************************************](************************************************************)\n[***************************************************************************************](*****************************************)";
				expect(redactContent(input)).toBe(expected);
			});

			test(`the same combined input with complete:true flattens punctuation but keeps macro-call brackets`, () => {
				const input = "\nbefore `single` after\nbefore ``double`` after\nbefore ```triple``` after\n`one` and ``two`` and ```three``` and ```mixed `up` some```\n[macro arg=\"value\"]\n[macro arg=||piped||]\n[macro arg=||piped content||]\n[macro arg=\"value\" a=c b=d]\n a=\"b\" c.d=\"e\" f-g=\"hi.j\" naked=true \nhttps://tenor.com/view/austin-powers-gif-5090756650443962254\n[link](http://rpgsage.app)\n[link](<http://rpgsage.app>)\n[Here is d20's list of additional deities](https://www.d20pfsrd.com/classes/core-classes/cleric/domains)\n[Here is the list of first-party domains, mapped to the first-party gods which have them](https://www.aonprd.com/ClericDomains.aspx)";
				const expected = "\nbefore ******** after\nbefore ********** after\nbefore ************ after\n***** and ******* and *********** and *********************\n[macro ***********]\n[macro *************]\n[macro *********************]\n[macro *********** *** ***]\n ***** ******* ********** ********** \nhttps://tenor.com/view/austin-powers-gif-5090756650443962254\n**************************\n****************************\n********************************************************************************************************\n************************************************************************************************************************************";
				expect(redactContent(input, { complete:true })).toBe(expected);
			});

		});

		describe("section toggles and option routing", () => {

			test(`codeBlocks:false leaves back-tick blocks alone while kv and mdLinks still redact`, () => {
				expect(redactContent("`cb` [l](http://x.io)", { codeBlocks:false })).toBe("`cb` [*](***********)");
			});

			test(`all three sections false returns the input untouched`, () => {
				expect(redactContent("`cb` [l](http://x.io) k=v", { codeBlocks:false, keyValuePairs:false, mdLinks:false })).toBe("`cb` [l](http://x.io) k=v");
			});

			test(`a string second arg is shorthand for { char }`, () => {
				expect(redactContent("`ab`", "#")).toBe("`##`");
			});

			test(`codeBlocks:true uses the shared defaults (same output as plain default)`, () => {
				expect(redactContent("`ab`", { codeBlocks:true })).toBe("`**`");
			});

			test(`sub-options route to their section: codeBlocks.contentChar only affects block content`, () => {
				expect(redactContent("`ab`", { codeBlocks:{ contentChar:"x" } })).toBe("`xx`");
			});

			test(`keyValuePairs sub-options route to the pair redactor: keyChar/valueChar`, () => {
				expect(redactContent(`[macro arg="value"]`, { keyValuePairs:{ keyChar:"k", valueChar:"v" } })).toBe(`[macro kkk="vvvvv"]`);
			});

			test(`mdLinks sub-options route to the link redactor: labelChar/urlChar`, () => {
				expect(redactContent("[link](http://rpgsage.app)", { mdLinks:{ labelChar:"l", urlChar:"u" } })).toBe("[llll](uuuuuuuuuuuuuuuuuu)");
			});

			test(`shared defaults spread into sub-options: char "&" reaches the kv redactor through keyValuePairs:true`, () => {
				expect(redactContent(`[macro arg="value"]`, { codeBlocks:false, mdLinks:false, keyValuePairs:true, char:"&" })).toBe(`[macro &&&="&&&&&"]`);
			});

		});

		describe("forEach/map callbacks", () => {

			test(`works as a map callback; the index and array args are ignored`, () => {
				expect(["before `single` after"].map(redactContent)).toStrictEqual(["before `******` after"]);
			});

			test(`works as a forEach callback without throwing`, () => {
				expect(() => ["before `single` after"].forEach(redactContent)).not.toThrow();
			});

		});

	});
});
