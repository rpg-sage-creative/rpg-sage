import { describe, expect, test } from "vitest";
import { testing } from "../../../build/ddb/internal/testing.js";

const { serialize, serializeKey } = testing;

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

			test(`-0 wraps as { $number:"-0" } — an N member cannot carry the sign`, () => {
				expect(serialize(-0)).toStrictEqual({ M:{ $number:{ S:"-0" } } });
			});

			test(`NaN/±Infinity wrap as { $number } — they are not valid N members`, () => {
				expect(serialize(NaN)).toStrictEqual({ M:{ $number:{ S:"NaN" } } });
				expect(serialize(Infinity)).toStrictEqual({ M:{ $number:{ S:"Infinity" } } });
				expect(serialize(-Infinity)).toStrictEqual({ M:{ $number:{ S:"-Infinity" } } });
			});

		});

		describe("unserializable values throw", () => {

			test(`function`, () => {
				expect(() => serialize(() => undefined)).toThrow("Cannot serialize: function");
			});

			test(`symbol`, () => {
				expect(() => serialize(Symbol("x"))).toThrow("Cannot serialize: symbol");
			});

		});

		describe("wrapped values", () => {

			test(`undefined wraps as { $undefined } instead of throwing`, () => {
				expect(serialize(undefined)).toStrictEqual({ M:{ $undefined:{ S:"undefined" } } });
			});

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

			test(`undefined keys wrap as { $undefined }, null keys serialize as NULL`, () => {
				expect(serialize({ a:undefined, b:null })).toStrictEqual({ M:{ a:{ M:{ $undefined:{ S:"undefined" } } }, b:{ NULL:true } } });
			});

		});

		describe("maps", () => {

			test(`Map → {$map: L} of native key/value pair members`, () => {
				expect(serialize(new Map([["k", 1]]))).toStrictEqual({
					M:{ $map:{ L:[{ L:[{ S:"k" }, { N:"1" }] }] } }
				});
			});

			test(`Map keys serialize by value — Date and bigint keys survive`, () => {
				const date = new Date("2020-01-02T03:04:05.000Z");
				expect(serialize(new Map([[date, 1n]]))).toStrictEqual({
					M:{ $map:{ L:[{ L:[{ M:{ $date:{ S:date.toISOString() } } }, { M:{ $bigint:{ S:"1" } } }] }] } }
				});
			});

			test(`empty Map → {$map: L:[]}`, () => {
				expect(serialize(new Map())).toStrictEqual({ M:{ $map:{ L:[] } } });
			});

		});

		describe("binary and boxed values", () => {

			test(`plain Uint8Array → B, same as Buffer`, () => {
				const result = serialize(new Uint8Array([1, 2])) as { B:Uint8Array; };
				expect(result.B).toBeInstanceOf(Uint8Array);
				expect([...result.B]).toStrictEqual([1, 2]);
			});

			test(`a Uint8Array view encodes only its own window`, () => {
				const backing = new Uint8Array([0, 1, 2, 0]);
				const result = serialize(backing.subarray(1, 3)) as { B:Uint8Array; };
				expect([...result.B]).toStrictEqual([1, 2]);
			});

			test(`boxed primitives serialize by value`, () => {
				expect(serialize(new String("x"))).toStrictEqual({ S:"x" });
				expect(serialize(new Number(5))).toStrictEqual({ N:"5" });
				expect(serialize(new Boolean(true))).toStrictEqual({ BOOL:true });
			});

		});

		describe("references", () => {

			test(`repeated references encode as { $ref } with the first occurrence's path`, () => {
				const shared = { x:1 };
				expect(serialize({ a:shared, b:shared })).toStrictEqual({
					M:{ a:{ M:{ x:{ N:"1" } } }, b:{ M:{ $ref:{ S:"a" } } } }
				});
			});

			test(`circular structures encode as { $ref } instead of overflowing the stack`, () => {
				const circular:{ self?:unknown } = {};
				circular.self = circular;
				expect(serialize(circular)).toStrictEqual({ M:{ self:{ M:{ $ref:{ S:"" } } } } });
			});

			test(`a Set containing NaN or -0 falls through to the $set wrapper — NS cannot carry them`, () => {
				expect(serialize(new Set([1, NaN]))).toStrictEqual({
					M:{ $set:{ L:[{ N:"1" }, { M:{ $number:{ S:"NaN" } } }] } }
				});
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
