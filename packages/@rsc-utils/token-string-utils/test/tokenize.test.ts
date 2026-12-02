import { describe, expect, test } from "vitest";
import { tokenize } from "../build/index.js";

describe("tokenize", () => {

	test(`tokenizes words, whitespace, and punctuation`, () => {
		const tokens = tokenize(`this is text.`, { word:/\w+/, whitespace:/\s+/, punctuation:/[^\w\s]/ }, `invalid`);
		expect(tokens).toStrictEqual([
			{ key:`word`, groups:{}, matches:[], token:`this` },
			{ key:`whitespace`, groups:{}, matches:[], token:` ` },
			{ key:`word`, groups:{}, matches:[], token:`is` },
			{ key:`whitespace`, groups:{}, matches:[], token:` ` },
			{ key:`word`, groups:{}, matches:[], token:`text` },
			{ key:`punctuation`, groups:{}, matches:[], token:`.` },
		]);
	});

	test(`captures named groups and match arrays on the winning parser`, () => {
		const tokens = tokenize(`hi first.last!`, { firstDotLast:/(?<first>\w+)\.(?<last>\w+)/, word:/\w+/, whitespace:/\s+/, punctuation:/[^\w\s]/ }, `invalid`);
		expect(tokens).toStrictEqual([
			{ key:`word`, groups:{}, matches:[], token:`hi` },
			{ key:`whitespace`, groups:{}, matches:[], token:` ` },
			{ key:`firstDotLast`, groups:{ first:`first`, last:`last` }, matches:[`first`, `last`], token:`first.last` },
			{ key:`punctuation`, groups:{}, matches:[], token:`!` },
		]);
	});

	test(`the defaultKey is "unknown" when not given`, () => {
		const tokens = tokenize(`ab-cd`, { word:/\w+/ });
		expect(tokens.map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
			{ key:`word`, token:`ab` },
			{ key:`unknown`, token:`-` },
			{ key:`word`, token:`cd` },
		]);
	});

	test(`text between matches is emitted as a default/unknown token`, () => {
		const tokens = tokenize(`ab-cd`, { word:/\w+/ }, `invalid`);
		expect(tokens[1]).toStrictEqual({ key:`invalid`, groups:{}, matches:[], token:`-` });
	});

	test(`tokenize("") === []`, () => {
		expect(tokenize(``, { word:/\w+/ })).toEqual([]);
	});

	test(`input with no matching parsers becomes a single default token`, () => {
		expect(tokenize(`abc`, {}, `invalid`).map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
			{ key:`invalid`, token:`abc` },
		]);
	});

	test(`the parser matching closest to the current position wins`, () => {
		const tokens = tokenize(`a123`, { later:/12/, first:/a/ });
		expect(tokens.map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
			{ key:`first`, token:`a` },
			{ key:`later`, token:`12` },
			{ key:`unknown`, token:`3` },
		]);
	});

	test(`on equal match positions the first parser wins`, () => {
		const tokens = tokenize(`abc`, { one:/\w+/, two:/\w+/ });
		expect(tokens.map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
			{ key:`one`, token:`abc` },
		]);
	});

	test(`a parser matching later in the string is chosen over unmatched text`, () => {
		const tokens = tokenize(`!!ab`, { word:/\w+/ });
		expect(tokens.map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
			{ key:`unknown`, token:`!!` },
			{ key:`word`, token:`ab` },
		]);
	});

	describe(`parser flags`, () => {

		test(`a global parser throws a TypeError naming the key`, () => {
			expect(() => tokenize(`ab`, { word:/\w+/g })).toThrow(TypeError);
			expect(() => tokenize(`ab`, { word:/\w+/g })).toThrow(/word/);
		});

		test(`a sticky parser throws a TypeError`, () => {
			expect(() => tokenize(`ab`, { word:/\w+/y })).toThrow(TypeError);
		});

		test(`a global and sticky parser throws a TypeError`, () => {
			expect(() => tokenize(`ab`, { word:/\w+/gy })).toThrow(TypeError);
		});

		test(`validation happens before any tokenizing, even when the bad parser would never win`, () => {
			expect(() => tokenize(`ab`, { word:/\w+/, bad:/\d+/g })).toThrow(TypeError);
		});

		test(`the caller's regexp lastIndex is never touched by a rejected parser`, () => {
			const shared = /\w+/g;
			expect(() => tokenize(`ab`, { word:shared })).toThrow(TypeError);
			expect(shared.lastIndex).toBe(0);
		});

		test(`other flags are accepted`, () => {
			expect(() => tokenize(`Ab`, { word:/\w+/i })).not.toThrow();
			expect(() => tokenize(`ab`, { word:/\w+/m })).not.toThrow();
			expect(() => tokenize(`ab`, { word:/\w+/s })).not.toThrow();
			expect(() => tokenize(`ab`, { word:/\w+/u })).not.toThrow();
			expect(() => tokenize(`ab`, { word:/\w+/v })).not.toThrow();
			expect(() => tokenize(`ab`, { word:/\w+/d })).not.toThrow();
		});

	});

	describe(`zero-length matches`, () => {

		test(`a zero-length match emits an empty token and the consumed character joins the next default token`, () => {
			const tokens = tokenize(`the grey`, { splitOn:/(?=grey)/ });
			expect(tokens.map(token => ({ key:token.key, token:token.token }))).toStrictEqual([
				{ key:`unknown`, token:`the ` },
				{ key:`splitOn`, token:`` },
				{ key:`splitOn`, token:`` },
				{ key:`unknown`, token:`grey` },
			]);
		});

		test(`tokens always round-trip back to the input for zero-length matching parsers`, () => {
			for (const [input, parsers] of [
				[`the grey`, { splitOn:/(?=grey)/ }],
				[`the grey`, { splitOn:/\b/ }],
				[`the grey`, { splitOn:/(?:)/ }],
				[`abc`, { splitOn:/x*/ }],
				[`a-b`, { splitOn:/(-|)/ }],
			] as [string, Record<string, RegExp>][]) {
				const tokens = tokenize(input, parsers);
				expect(tokens.map(token => token.token).join(``)).toBe(input);
			}
		});

		test(`a zero-length match at the current position does not hang`, () => {
			expect(tokenize(`abc`, { splitOn:/x*/ }).length).toBeGreaterThan(0);
		});

		test(`pending characters flush as a final default token`, () => {
			const tokens = tokenize(`ab`, { splitOn:/(?:)/ });
			expect(tokens.at(-1)!.key).toBe(`unknown`);
			expect(tokens.at(-1)!.token.length).toBeGreaterThan(0);
		});

	});

});
