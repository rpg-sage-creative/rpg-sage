import { describe, expect, test } from "vitest";
import { removeAccents } from "../../build/index.js";

describe("normalize", () => {
	describe("removeAccents", () => {

		test(`plain letters are untouched: "a" and "b"`, () => {
			expect(removeAccents("a")).toBe("a");
			expect(removeAccents("b")).toBe("b");
		});

		test(`empty string returns empty string`, () => {
			expect(removeAccents("")).toBe("");
		});

		test(`a-family: "àáâäǎãåā" all reduce to a`, () => {
			expect(removeAccents("àáâäǎãåā")).toBe("aaaaaaaa");
		});

		test(`c-family: "çćčċ" all reduce to c`, () => {
			expect(removeAccents("çćčċ")).toBe("cccc");
		});

		test(`d-family: "ď" reduces to d`, () => {
			expect(removeAccents("ď")).toBe("d");
		});

		test(`e-family: "èéêëěẽēėę" all reduce to e`, () => {
			expect(removeAccents("èéêëěẽēėę")).toBe("eeeeeeeee");
		});

		test(`the ff-ligature "\\uFB00" expands to "ff" via NFKD`, () => {
			expect(removeAccents("ﬀ")).toBe("ff");
		});

		test(`g-family: "ğġ" reduce to g`, () => {
			expect(removeAccents("ğġ")).toBe("gg");
		});

		test(`i-family: "ìíîïǐĩīį" all reduce to i`, () => {
			expect(removeAccents("ìíîïǐĩīį")).toBe("iiiiiiii");
		});

		test(`k-family: "ķ" reduces to k`, () => {
			expect(removeAccents("ķ")).toBe("k");
		});

		test(`l-family: "ļľ" reduce to l`, () => {
			expect(removeAccents("ļľ")).toBe("ll");
		});

		test(`n-family: "ñńņň" all reduce to n`, () => {
			expect(removeAccents("ñńņň")).toBe("nnnn");
		});

		test(`o-family: "òóôöǒõō" all reduce to o`, () => {
			expect(removeAccents("òóôöǒõō")).toBe("ooooooo");
		});

		test(`r-family: "ř" reduces to r`, () => {
			expect(removeAccents("ř")).toBe("r");
		});

		test(`s-family: "şșśš" all reduce to s`, () => {
			expect(removeAccents("şșśš")).toBe("ssss");
		});

		test(`t-family: "țť" reduce to t`, () => {
			expect(removeAccents("țť")).toBe("tt");
		});

		test(`u-family: "ùúûüǔũūűů" all reduce to u`, () => {
			expect(removeAccents("ùúûüǔũūűů")).toBe("uuuuuuuuu");
		});

		test(`w-family: "ŵ" reduces to w`, () => {
			expect(removeAccents("ŵ")).toBe("w");
		});

		test(`y-family: "ýŷÿ" all reduce to y`, () => {
			expect(removeAccents("ýŷÿ")).toBe("yyy");
		});

		test(`z-family: "źžż" all reduce to z`, () => {
			expect(removeAccents("źžż")).toBe("zzz");
		});

		test(`letters with no NFKD accent decomposition are returned as-is (quirk)`, () => {
			expect(removeAccents("æ")).toBe("æ"); // ae ligature kept
			expect(removeAccents("ð")).toBe("ð"); // eth kept
			expect(removeAccents("ħ")).toBe("ħ"); // h-bar kept
			expect(removeAccents("ı")).toBe("ı"); // dotless i kept
			expect(removeAccents("ł")).toBe("ł"); // l-stroke kept
			expect(removeAccents("œ")).toBe("œ"); // oe ligature kept
			expect(removeAccents("ø")).toBe("ø"); // o-slash kept
			expect(removeAccents("ß")).toBe("ß"); // sharp s kept
			expect(removeAccents("þ")).toBe("þ"); // thorn kept
		});

	});
});
