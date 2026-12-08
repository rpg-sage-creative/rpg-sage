import { describe, expect, test } from "vitest";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { testing } from "../../../build/ddb/internal/testing.js";

const { serialize, deserialize, deserializeObject } = testing;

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

		describe("encodeJson-convention wrappers", () => {

			test(`{$undefined: S} → undefined`, () => {
				expect(deserialize({ M:{ $undefined:{ S:"undefined" } } })).toBeUndefined();
			});

			test(`{$number: S} restores the four payloads with exact identity`, () => {
				expect(Object.is(deserialize({ M:{ $number:{ S:"-0" } } }), -0)).toBe(true);
				expect(Number.isNaN(deserialize({ M:{ $number:{ S:"NaN" } } }) as number)).toBe(true);
				expect(deserialize({ M:{ $number:{ S:"Infinity" } } })).toBe(Infinity);
				expect(deserialize({ M:{ $number:{ S:"-Infinity" } } })).toBe(-Infinity);
			});

			test(`a $number payload outside the exact set stays literal`, () => {
				expect(deserialize({ M:{ $number:{ S:"5" } } })).toStrictEqual({ $number:"5" });
			});

			test(`a wrapper look-alike with extra keys stays literal`, () => {
				expect(deserialize({ M:{ $undefined:{ S:"undefined" }, other:{ N:"1" } } })).toStrictEqual({ $undefined:"undefined", other:1 });
			});

			test(`{$map: L} of native pairs → Map, keys and values decoded`, () => {
				const date = new Date("2020-01-02T03:04:05.000Z");
				expect(deserialize({ M:{ $map:{ L:[{ L:[{ S:"k" }, { N:"1" }] }, { L:[{ M:{ $date:{ S:date.toISOString() } } }, { M:{ $bigint:{ S:"7" } } }] }] } } })).toStrictEqual(
					new Map<unknown, unknown>([["k", 1], [date, 7n]])
				);
			});

			test(`empty {$map: L:[]} → empty Map`, () => {
				expect(deserialize({ M:{ $map:{ L:[] } } })).toStrictEqual(new Map());
			});

		});

		describe("refs", () => {

			test(`a repeated object reference resolves to shared identity`, () => {
				const decoded = deserializeObject<{ a:any, b:any }>({
					a:{ M:{ x:{ N:"1" } } },
					b:{ M:{ $ref:{ S:"a" } } },
				});
				expect(decoded.b).toBe(decoded.a);
			});

			test(`a forward reference resolves in the second pass`, () => {
				const decoded = deserializeObject<{ a:any, b:any }>({
					a:{ M:{ $ref:{ S:"b" } } },
					b:{ M:{ x:{ N:"1" } } },
				});
				expect(decoded.a).toBe(decoded.b);
			});

			test(`an unresolvable ref stays literal`, () => {
				expect(deserializeObject({ a:{ M:{ $ref:{ S:"nope" } } } })).toStrictEqual({ a:{ $ref:"nope" } });
			});

			test(`refs inside arrays and Sets resolve`, () => {
				const decoded = deserializeObject<{ list:any[], s:Set<any> }>({
					list:{ L:[{ M:{ x:{ N:"1" } } }, { M:{ $ref:{ S:"list.0" } } }] },
					// the Set member refs across containers — a ref to the Set's own member 0 would dedupe away, since Sets hold identity
					s:{ M:{ $set:{ L:[{ M:{ y:{ N:"2" } } }, { M:{ $ref:{ S:"list.0" } } }] } } },
				});
				expect(decoded.list[1]).toBe(decoded.list[0]);
				expect([...decoded.s][1]).toBe(decoded.list[0]);
			});

			test(`a ref to the root resolves as identity`, () => {
				const circular:{ self?:unknown } = {};
				circular.self = circular;
				const decoded = deserialize(serialize(circular)) as { self:any };
				expect(decoded.self).toBe(decoded);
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

		describe("serialize → deserialize round-trips", () => {

			test(`primitives, null, and undefined survive`, () => {
				for (const value of [1, 1.5, "s", "", true, false, null, undefined]) {
					expect(deserialize(serialize(value))).toStrictEqual(value);
				}
			});

			test(`non-finite numbers and -0 survive with exact identity`, () => {
				expect(Object.is(deserialize(serialize(-0)) as number, -0)).toBe(true);
				expect(Number.isNaN(deserialize(serialize(NaN)) as number)).toBe(true);
				expect(deserialize(serialize(Infinity))).toBe(Infinity);
				expect(deserialize(serialize(-Infinity))).toBe(-Infinity);
			});

			test(`Date, bigint, and Buffer survive`, () => {
				const date = new Date("2020-01-02T03:04:05.000Z");
				expect(deserialize(serialize(date))).toStrictEqual(date);
				expect(deserialize(serialize(12345678901234567890n))).toBe(12345678901234567890n);
				expect(deserialize(serialize(Buffer.from([1, 2])))).toStrictEqual(Buffer.from([1, 2]));
			});

			test(`a plain Uint8Array round-trips as a Buffer — B carries no subtype marker`, () => {
				const restored = deserialize(serialize(new Uint8Array([1, 2])));
				expect(Buffer.isBuffer(restored)).toBe(true);
				expect(restored).toStrictEqual(Buffer.from([1, 2]));
			});

			test(`Maps with special keys and values survive`, () => {
				const map = new Map<unknown, unknown>([[new Date("2020-01-02T03:04:05.000Z"), 1n], ["k", undefined], [NaN, new Set([2])]]);
				expect(deserialize(serialize(map))).toStrictEqual(map);
			});

			test(`Sets survive — homogeneous use SS/NS, special members fall through to $set`, () => {
				expect(deserialize(serialize(new Set(["a", "b"])))).toStrictEqual(new Set(["a", "b"]));
				expect(deserialize(serialize(new Set([1, 2])))).toStrictEqual(new Set([1, 2]));
				expect(deserialize(serialize(new Set([1, "a"])))).toStrictEqual(new Set([1, "a"]));
				expect(deserialize(serialize(new Set([NaN])))).toStrictEqual(new Set([NaN]));
			});

			test(`nested structures survive`, () => {
				const value = { a:[1, { b:"c" }], d:new Map([["e", new Set([new Date("2020-01-02T03:04:05.000Z")])]]), f:Buffer.from([9]) };
				expect(deserialize(serialize(value))).toStrictEqual(value);
			});

			test(`boxed primitives round-trip by value`, () => {
				expect(deserialize(serialize(new String("x")))).toBe("x");
				expect(deserialize(serialize(new Number(5)))).toBe(5);
			});

			test(`shared references restore as shared identity`, () => {
				const shared = { x:1 };
				const restored = deserialize(serialize({ a:shared, b:shared })) as { a:any, b:any };
				expect(restored.b).toBe(restored.a);
			});

			test(`cycles restore as real cycles`, () => {
				const circular:{ self?:unknown, list:unknown[] } = { list:[] };
				circular.self = circular;
				circular.list.push(circular);
				const restored = deserialize(serialize(circular)) as { self:any, list:any[] };
				expect(restored.self).toBe(restored);
				expect(restored.list[0]).toBe(restored);
			});

		});

	});
});
