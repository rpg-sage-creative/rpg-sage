import { describe, expect, test } from "vitest";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import * as deserializeModule from "../../../build/ddb/internal/deserialize.js";

// TYPING GAP: both exports are @internal, so stripInternal drops them from the emitted .d.ts
// (export {}) — but the runtime exports remain.
const { deserialize, deserializeObject } = deserializeModule as unknown as {
	deserialize: (value: AttributeValue) => unknown;
	deserializeObject: <T>(value: Record<string, AttributeValue>) => T;
};

describe("ddb", () => {
	describe("deserialize", () => {

		describe("null and booleans", () => {

			test(`NULL:true → null`, () => {
				expect(deserialize({ NULL:true })).toBeNull();
			});

			test(`QUIRK: only true maps to null — NULL:false deserializes to undefined`, () => {
				expect(deserialize({ NULL:false })).toBeUndefined();
			});

			test(`BOOL true/false`, () => {
				expect(deserialize({ BOOL:true })).toBe(true);
				expect(deserialize({ BOOL:false })).toBe(false);
			});

		});

		describe("strings and numbers", () => {

			test(`S — empty string included`, () => {
				expect(deserialize({ S:"" })).toBe("");
				expect(deserialize({ S:"one" })).toBe("one");
			});

			test(`N parses to a number`, () => {
				expect(deserialize({ N:"1" })).toBe(1);
				expect(deserialize({ N:"1.2" })).toBe(1.2);
			});

		});

		describe("lists", () => {

			test(`empty L → []`, () => {
				expect(deserialize({ L:[] })).toStrictEqual([]);
			});

			test(`mixed L recurses element-wise, preserving order`, () => {
				expect(deserialize({ L:[{ S:"" }, { N:"0" }, { M:{ a:{ S:"A" } } }] })).toStrictEqual(["", 0, { a:"A" }]);
			});

		});

		describe("sets", () => {

			test(`SS → Set<string>`, () => {
				expect(deserialize({ SS:["a", "b", "c"] })).toStrictEqual(new Set(["a", "b", "c"]));
			});

			test(`NS → Set<number> with members converted`, () => {
				expect(deserialize({ NS:["1", "2", "3"] })).toStrictEqual(new Set([1, 2, 3]));
			});

			test(`the {$set: L} wrapper → mixed Set`, () => {
				expect(deserialize({ M:{ $set:{ L:[{ N:"1" }, { S:"2" }] } } })).toStrictEqual(new Set([1, "2"]));
			});

		});

		describe("wrapped values", () => {

			test(`{$bigint: S} → exact BigInt beyond Number precision`, () => {
				expect(deserialize({ M:{ $bigint:{ S:"12345678901234567890" } } })).toBe(12345678901234567890n);
			});

			test(`{$date: S} → Date`, () => {
				expect(deserialize({ M:{ $date:{ S:"2020-01-02T03:04:05.000Z" } } })).toStrictEqual(new Date("2020-01-02T03:04:05.000Z"));
			});

			test(`B → Buffer`, () => {
				const result = deserialize({ B:new Uint8Array([1, 2]) });
				expect(Buffer.isBuffer(result)).toBe(true);
				expect(result).toStrictEqual(Buffer.from([1, 2]));
			});

		});

		describe("objects", () => {

			test(`empty M → {}`, () => {
				expect(deserialize({ M:{} })).toStrictEqual({});
			});

			test(`nested M recurses`, () => {
				expect(deserialize({ M:{ a:{ S:"A" }, b:{ M:{ c:{ S:"C" } } } } })).toStrictEqual({ a:"A", b:{ c:"C" } });
			});

		});

		describe("unrecognized attribute values throw", () => {

			test(`{} → "Cannot deserialize: {}"`, () => {
				// TYPING GAP: the throw path is only reachable with a value AttributeValue cannot type — cast to reach the runtime guard.
				expect(() => deserialize({} as AttributeValue)).toThrow(`Cannot deserialize: {}`);
			});

		});

		describe("deserializeObject", () => {

			test(`every key deserializes, including the wrapper types`, () => {
				expect(deserializeObject({
					id:{ S:"123" },
					objectType:{ S:"Character" },
					numberValue:{ N:"1234567890" },
					nullValue:{ NULL:true },
					dateValue:{ M:{ $date:{ S:"2020-01-02T03:04:05.000Z" } } },
					bigintValue:{ M:{ $bigint:{ S:"12345678901234567890" } } },
				})).toStrictEqual({
					id:"123",
					objectType:"Character",
					numberValue:1234567890,
					nullValue:null,
					dateValue:new Date("2020-01-02T03:04:05.000Z"),
					bigintValue:12345678901234567890n,
				});
			});

			test(`empty record → {}`, () => {
				expect(deserializeObject({})).toStrictEqual({});
			});

		});

	});
});
