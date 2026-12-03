import { describe, expect, test } from "vitest";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import * as serializeModule from "../../../build/ddb/internal/serialize.js";

// TYPING GAP: the `unknown` implementation signature is @internal, so stripInternal drops it from
// the emitted .d.ts — only the literal-name overloads ("boolean", "number", …) survive typing.
// The runtime still accepts any value; tests cast to reach it.
const { serialize } = serializeModule as unknown as {
	serialize: (value: unknown) => AttributeValue;
};
const { serializeKey } = serializeModule;

describe("ddb", () => {
	describe("serialize", () => {

		describe("null and booleans", () => {

			test(`null → NULL:true`, () => {
				expect(serialize(null)).toStrictEqual({ NULL:true });
			});

			test(`true/false → BOOL`, () => {
				expect(serialize(true)).toStrictEqual({ BOOL:true });
				expect(serialize(false)).toStrictEqual({ BOOL:false });
			});

		});

		describe("strings", () => {

			test(`empty string survives as S`, () => {
				expect(serialize("")).toStrictEqual({ S:"" });
			});

			test(`non-empty string → S`, () => {
				expect(serialize("one")).toStrictEqual({ S:"one" });
			});

		});

		describe("numbers", () => {

			test(`integers and decimals stringify into N`, () => {
				expect(serialize(1)).toStrictEqual({ N:"1" });
				expect(serialize(1.2)).toStrictEqual({ N:"1.2" });
			});

			test(`-0 stringifies to "0"`, () => {
				expect(serialize(-0)).toStrictEqual({ N:"0" });
			});

			test(`QUIRK: NaN/Infinity serialize unchecked — DDB would reject these N members`, () => {
				expect(serialize(NaN)).toStrictEqual({ N:"NaN" });
				expect(serialize(Infinity)).toStrictEqual({ N:"Infinity" });
			});

		});

		describe("unserializable values throw", () => {

			test(`function`, () => {
				expect(() => serialize(() => undefined)).toThrow("Cannot serialize: function");
			});

			test(`symbol`, () => {
				expect(() => serialize(Symbol("x"))).toThrow("Cannot serialize: symbol");
			});

			test(`undefined`, () => {
				expect(() => serialize(undefined)).toThrow("Cannot serialize: undefined");
			});

		});

		describe("wrapped values", () => {

			test(`Date → {$date: ISO string}`, () => {
				const date = new Date("2020-01-02T03:04:05.000Z");
				expect(serialize(date)).toStrictEqual({ M:{ $date:{ S:date.toISOString() } } });
			});

			test(`bigint → {$bigint: string} — precision beyond Number survives`, () => {
				expect(serialize(10n)).toStrictEqual({ M:{ $bigint:{ S:"10" } } });
				expect(serialize(12345678901234567890n)).toStrictEqual({ M:{ $bigint:{ S:"12345678901234567890" } } });
			});

			test(`Buffer → B carrying a Uint8Array copy`, () => {
				const result = serialize(Buffer.from([1, 2])) as { B:Uint8Array; };
				expect(result.B).toBeInstanceOf(Uint8Array);
				expect([...result.B]).toStrictEqual([1, 2]);
			});

		});

		describe("arrays", () => {

			test(`empty array → L:[]`, () => {
				expect(serialize([])).toStrictEqual({ L:[] });
			});

			test(`mixed arrays recurse element-wise, preserving order`, () => {
				expect(serialize(["", 0, { a:"A" }])).toStrictEqual({ L:[{ S:"" }, { N:"0" }, { M:{ a:{ S:"A" } } }] });
			});

		});

		describe("sets", () => {

			test(`string-only Set → SS`, () => {
				expect(serialize(new Set(["a", "b", "c"]))).toStrictEqual({ SS:["a", "b", "c"] });
			});

			test(`number-only Set → NS with String() members`, () => {
				expect(serialize(new Set([1, 2, 3]))).toStrictEqual({ NS:["1", "2", "3"] });
			});

			test(`QUIRK: empty Set becomes the $set wrapper, not SS/NS — no member exists to classify it`, () => {
				expect(serialize(new Set())).toStrictEqual({ M:{ $set:{ L:[] } } });
			});

			test(`mixed Set → {$set: L} with each element serialized individually`, () => {
				expect(serialize(new Set([1, "2"]))).toStrictEqual({ M:{ $set:{ L:[{ N:"1" }, { S:"2" }] } } });
			});

		});

		describe("objects", () => {

			test(`empty object → M:{}`, () => {
				expect(serialize({})).toStrictEqual({ M:{} });
			});

			test(`nested objects recurse`, () => {
				expect(serialize({ a:"A" })).toStrictEqual({ M:{ a:{ S:"A" } } });
				expect(serialize({ a:"A", b:{ c:"C" }, d:[1] })).toStrictEqual({
					M:{ a:{ S:"A" }, b:{ M:{ c:{ S:"C" } } }, d:{ L:[{ N:"1" }] } },
				});
			});

			test(`undefined keys are dropped, null keys serialize as NULL`, () => {
				expect(serialize({ a:undefined, b:null })).toStrictEqual({ M:{ b:{ NULL:true } } });
			});

		});

		describe("serializeKey", () => {

			test(`id/objectType serialize as S members`, () => {
				expect(serializeKey({ id:"123", objectType:"Character" })).toStrictEqual({
					id:{ S:"123" },
					objectType:{ S:"Character" },
				});
			});

		});

	});
});
