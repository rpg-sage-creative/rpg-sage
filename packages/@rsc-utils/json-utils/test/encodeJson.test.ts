import { describe, expect, test } from "vitest";
import { encodeJson } from "../build/index.js";

const date = new Date("2020-06-01T12:34:56.789Z");
const dateString = date.toISOString();

describe("encodeJson", () => {

	// bigint and date handling

	test("encodeJson wraps a top-level bigint as { $bigint }", () => {
		expect(encodeJson(1n)).toBe(JSON.stringify({ $bigint:"1" }));
	});

	test("encodeJson wraps a top-level Date as { $date }", () => {
		expect(encodeJson(date)).toBe(JSON.stringify({ $date:dateString }));
	});

	test("encodeJson wraps a bigint property", () => {
		expect(encodeJson({ a:"Apple", b:1n })).toBe(JSON.stringify({ a:"Apple", b:{ $bigint:"1" } }));
	});

	test("encodeJson wraps a Date property", () => {
		expect(encodeJson({ a:"Apple", d:date })).toBe(JSON.stringify({ a:"Apple", d:{ $date:dateString } }));
	});

	test("encodeJson wraps bigints inside arrays", () => {
		expect(encodeJson([1n, 2n, 3n])).toBe(JSON.stringify([{ $bigint:"1" }, { $bigint:"2" }, { $bigint:"3" }]));
	});

	test("encodeJson wraps Dates inside arrays", () => {
		expect(encodeJson([date, date, date])).toBe(JSON.stringify([{ $date:dateString }, { $date:dateString }, { $date:dateString }]));
	});

	// the wrapper only fires on real bigint/date values, not on look-alike strings
	test("encodeJson leaves a $bigint string property alone", () => {
		expect(encodeJson({ a:"Apple", $bigint:"1" })).toBe(JSON.stringify({ a:"Apple", $bigint:"1" }));
	});

	test("encodeJson leaves a $date string property alone", () => {
		expect(encodeJson({ a:"Apple", $date:dateString })).toBe(JSON.stringify({ a:"Apple", $date:dateString }));
	});

	// JSON cannot represent these numbers, so they wrap for lossless decodeJson restore

	test("encodeJson wraps NaN as { $number }", () => {
		expect(encodeJson(NaN)).toBe('{"$number":"NaN"}');
	});

	test("encodeJson wraps -0 but not +0", () => {
		expect(encodeJson(-0)).toBe('{"$number":"-0"}');
		expect(encodeJson(0)).toBe("0");
	});

	test("encodeJson wraps ±Infinity with signed payloads", () => {
		expect(encodeJson(Infinity)).toBe('{"$number":"Infinity"}');
		expect(encodeJson(-Infinity)).toBe('{"$number":"-Infinity"}');
	});

	test("encodeJson wraps non-finite numbers nested in objects", () => {
		expect(encodeJson({ a:-0, b:NaN, c:Infinity })).toBe('{"a":{"$number":"-0"},"b":{"$number":"NaN"},"c":{"$number":"Infinity"}}');
	});

	// preserve.preserveUndefined true wraps undefined object keys instead of dropping them (restored by decodeJson's post-parse walk); the default mode drops object keys

	test("encodeJson wraps keys with undefined values when preserve.preserveUndefined is true", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:true } })).toBe('{"a":"Apple","b":{"$undefined":"undefined"}}');
	});

	test("encodeJson wraps array elements with undefined values", () => {
		expect(encodeJson([undefined, 1])).toBe('[{"$undefined":"undefined"},1]');
	});

	// Buffer/Uint8Array stringify as { "0":104, ... } — they wrap as base64 for lossless decodeJson restore

	test("encodeJson wraps a top-level Buffer as { $buffer }", () => {
		expect(encodeJson(Buffer.from("hi"))).toBe(JSON.stringify({ $buffer:"aGk=" }));
	});

	test("encodeJson wraps a top-level Uint8Array as { $uint8array }", () => {
		expect(encodeJson(new Uint8Array([104, 105]))).toBe(JSON.stringify({ $uint8array:"aGk=" }));
	});

	test("encodeJson wraps an empty Buffer", () => {
		expect(encodeJson(Buffer.alloc(0))).toBe(JSON.stringify({ $buffer:"" }));
	});

	test("encodeJson wraps Buffer and Uint8Array properties", () => {
		expect(encodeJson({ a:"Apple", b:Buffer.from("hi"), c:new Uint8Array([104, 105]) })).toBe(JSON.stringify({ a:"Apple", b:{ $buffer:"aGk=" }, c:{ $uint8array:"aGk=" } }));
	});

	test("encodeJson wraps binary data inside arrays", () => {
		expect(encodeJson([Buffer.from("hi"), new Uint8Array([104, 105])])).toBe(JSON.stringify([{ $buffer:"aGk=" }, { $uint8array:"aGk=" }]));
	});

	test("encodeJson encodes only a Uint8Array view's own window", () => {
		const backing = new Uint8Array([0, 104, 105, 0]);
		expect(encodeJson(backing.subarray(1, 3))).toBe(JSON.stringify({ $uint8array:"aGk=" }));
	});

	test("encodeJson leaves a $buffer string property alone", () => {
		expect(encodeJson({ a:"Apple", $buffer:"aGk=" })).toBe(JSON.stringify({ a:"Apple", $buffer:"aGk=" }));
	});

	test("encodeJson encodes repeated Buffer references as { $ref }", () => {
		const shared = Buffer.from("hi");
		expect(encodeJson({ a:shared, b:shared })).toBe('{"a":{"$buffer":"aGk="},"b":{"$ref":"a"}}');
	});

	// Maps wrap as key/value pair arrays with BOTH sides pre-encoded (raw "stunned" is not valid JSON for decodeJson)

	test("encodeJson wraps a Map as { $map } of encoded key/value pairs", () => {
		expect(encodeJson(new Map([["k", 1]]))).toBe(JSON.stringify({ $map:[['"k"', "1"]] }));
	});

	test("encodeJson pre-encodes special values inside Maps and Sets", () => {
		expect(encodeJson(new Set(["a", date]))).toBe(JSON.stringify({ $set:['"a"', `{"$date":"${dateString}"}`] }));
	});

	// standard JSON behavior

	test("encodeJson preserves null values", () => {
		expect(encodeJson({ a:"Apple", b:null })).toBe('{"a":"Apple","b":null}');
	});

	// JSON.stringify(undefined) returns undefined instead of a string — the legacy drop-in contract is kept at the root
	test("encodeJson(undefined) returns undefined", () => {
		expect(encodeJson(undefined)).toBeUndefined();
	});

	// functions and symbols at the root also stringify to undefined
	test("encodeJson(function) at the root returns undefined", () => {
		expect(encodeJson(() => {})).toBeUndefined();
	});

	test("encodeJson(symbol) at the root returns undefined", () => {
		expect(encodeJson(Symbol("s"))).toBeUndefined();
	});

	// replacers

	test("encodeJson uses a function replacer", () => {
		expect(encodeJson({ a:1, b:2 }, (key:string, value:unknown) => key === "b" ? undefined : value)).toBe('{"a":1}');
	});

	test("encodeJson filters keys with an array replacer", () => {
		expect(encodeJson({ a:1, b:2 }, ["a"])).toBe('{"a":1}');
		expect(encodeJson({ a:{ x:1, y:2 }, b:3 }, ["a", "x"])).toBe('{"a":{"x":1}}');
	});

	// unlisted array indices serialize as null (standard JSON.stringify array-replacer behavior)
	test("encodeJson nulls out array indices missing from an array replacer", () => {
		expect(encodeJson([1, 2, 3], ["0", "2"])).toBe("[1,null,3]");
	});

	// a replacer that drops the root value makes JSON.stringify return undefined for it too
	test("encodeJson with a replacer that drops the root returns undefined instead of throwing", () => {
		expect(encodeJson({ a:1 }, () => undefined)).toBeUndefined();
	});

	// the bigint/date wrap happens before a user function replacer is consulted for those keys
	test("encodeJson wraps bigint and date even when a function replacer is given", () => {
		const seen:string[] = [];
		const out = encodeJson({ b:5n, d:date }, (key:string, value:unknown) => {
			seen.push(key);
			return value;
		});
		expect(out).toBe(JSON.stringify({ b:{ $bigint:"5" }, d:{ $date:dateString } }));
		// the user replacer never receives the raw bigint/date keys, only their wrapper properties
		expect(seen).toStrictEqual(["", "$bigint", "$date"]);
	});

	// space formatting

	test("encodeJson formats the output with space", () => {
		expect(encodeJson({ a:1 }, null, 2)).toBe('{\n  "a": 1\n}');
	});

	test("encodeJson with space=2 keeps simple objects pretty", () => {
		expect(encodeJson({ a:"Apple" }, null, 2)).toBe('{\n  "a": "Apple"\n}');
	});

	// drop-in contract: for any input WITHOUT a special case in encodeJson (bigint/Date/non-finite-number/-0/undefined/Buffer/Uint8Array/$map/$set wrapping, repeated object references),
	// the output must be identical to JSON.stringify's.
	// uniform sweep over a fixed list — one assertion per value, not distinct-case tests (escapeRegExp precedent).
	const dropInValues:[label:string, value:unknown][] = [
		["null", null],
		["undefined", undefined],
		["true", true],
		["false", false],
		["0", 0],
		["-5", -5],
		["3.14", 3.14],
		["1e21", 1e21],
		["empty string", ""],
		["string w/ quotes, newline, tab, emoji, lone surrogate", "hello \"world\"\n\ttabbed \u{1F600} lone-surrogate:\uD800"],
		["empty object", {}],
		["empty array", []],
		["simple object", { a:1, b:"x" }],
		["nested object/array", { a:{ b:[1,"two",null] }, c:true }],
		["Error object", new Error("boom")],
		["Error w/ enumerable prop", Object.assign(new Error("e"), { code:"X" })],
		["function at root", () => {}],
		["symbol at root", Symbol("s")],
		["symbol-keyed object", { [Symbol("k")]:1 }],
		["boxed String", new String("x")],
		["boxed Number", new Number(5)],
		["toJSON object", { toJSON() { return { a:1 }; } }]
	];

	test("encodeJson is a drop-in for JSON.stringify on every non-special value (default args)", () => {
		for (const [label, value] of dropInValues) {
			expect(encodeJson(value), label).toBe(JSON.stringify(value));
		}
	});

	test("encodeJson is a drop-in for JSON.stringify on every non-special value (space=2 formatting)", () => {
		for (const [label, value] of dropInValues) {
			expect(encodeJson(value, null, 2), label).toBe(JSON.stringify(value, null, 2));
		}
	});

	// circular references encode as { $ref:"key.path" } pointing at the first occurrence instead of throwing (JSON.stringify still throws)

	test("encodeJson encodes a self-referencing root with an empty path", () => {
		const circular:{ self?:unknown } = {};
		circular.self = circular;
		expect(encodeJson(circular)).toBe('{"self":{"$ref":""}}');
	});

	test("encodeJson encodes a cycle back to the root as { $ref:'' }", () => {
		const child:{ name:string, parent?:unknown } = { name:"child" };
		const root = { data:child };
		child.parent = root;
		expect(encodeJson(root)).toBe('{"data":{"name":"child","parent":{"$ref":""}}}');
	});

	test("encodeJson encodes a cycle back to a nested object with its dot-notation path", () => {
		const leaf:{ up?:unknown } = {};
		const middle:{ b:typeof leaf } = { b:leaf };
		const root:{ a:typeof middle } = { a:middle };
		leaf.up = middle;
		expect(encodeJson(root)).toBe('{"a":{"b":{"up":{"$ref":"a"}}}}');
	});

	test("encodeJson encodes cycles through arrays with index paths", () => {
		const list:{ back?:unknown }[] = [{}];
		const root = { list };
		list[0].back = root;
		expect(encodeJson(root)).toBe('{"list":[{"back":{"$ref":""}}]}');

		const arr:any[] = [1];
		arr.push(arr);
		expect(encodeJson(arr)).toBe('[1,{"$ref":""}]');

		const inner:any[] = [];
		const outer:{ x:{ y:any[] } } = { x:{ y:inner } };
		inner[0] = outer.x;
		expect(encodeJson(outer)).toBe('{"x":{"y":[{"$ref":"x"}]}}');
	});

	test("encodeJson encodes cycles through Sets and Maps as { $ref }", () => {
		const set:Set<unknown> = new Set();
		set.add(set);
		expect(encodeJson(set)).toBe(JSON.stringify({ $set:['{"$ref":""}'] }));

		const root:{ m?:Map<string,unknown> } = {};
		root.m = new Map([["self", root]]);
		expect(encodeJson(root)).toBe(JSON.stringify({ m:{ $map:[['"self"', '{"$ref":""}']] } }));
	});

	test("encodeJson encodes a cycle from an object into a Set that contains it", () => {
		const holder:{ s?:Set<unknown> } = {};
		holder.s = new Set([holder]);
		expect(encodeJson(holder)).toBe(JSON.stringify({ s:{ $set:['{"$ref":""}'] } }));
	});

	test("encodeJson encodes repeated references as { $ref } even when not circular", () => {
		const shared = { x:1 };
		expect(encodeJson({ a:shared, b:shared })).toBe('{"a":{"x":1},"b":{"$ref":"a"}}');

		const tail:{ v:number, next?:unknown } = { v:2 };
		const head:{ v:number, next?:typeof tail, again?:typeof tail } = { v:1, next:tail, again:tail };
		expect(encodeJson(head)).toBe('{"v":1,"next":{"v":2},"again":{"$ref":"next"}}');

		// the first occurrence keeps the pointer — a third repeat still resolves to it
		const trio = { deep:{ id:7 } };
		const root = { x:trio.deep, y:trio.deep, z:trio.deep };
		expect(encodeJson(root)).toBe('{"x":{"id":7},"y":{"$ref":"x"},"z":{"$ref":"x"}}');
	});

	test("repeated Map and Set references encode as { $ref }", () => {
		const set = new Set([1]);
		expect(encodeJson({ a:set, b:set })).toBe(JSON.stringify({ a:{ $set:["1"] }, b:{ $ref:"a" } }));

		// an object first seen inside a stunned entry is still found by later plain occurrences
		const shared = { id:1 };
		const root = { m:new Map([["k", shared]]), o:shared };
		expect(encodeJson(root)).toBe(JSON.stringify({ m:{ $map:[['"k"', '{"id":1}']] }, o:{ $ref:"m.$map.0.1" } }));
	});

	test("boxed primitives serialize by value on every occurrence", () => {
		const boxed = new Number(5);
		expect(encodeJson({ a:boxed, b:boxed })).toBe('{"a":5,"b":5}');
	});

	test("circular structures still throw TypeError from JSON.stringify", () => {
		const circular:{ self?:unknown } = {};
		circular.self = circular;
		expect(() => JSON.stringify(circular)).toThrow(TypeError);
	});

	test("encodeJson drops undefined object keys by default — preserveUndefined is opt-in", () => {
		expect(encodeJson({ a:"Apple", b:undefined })).toBe('{"a":"Apple"}');
	});

	test("encodeJson preserve.preserveUndefined false drops object keys and nulls array slots like JSON.stringify", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:false } })).toBe('{"a":"Apple"}');
		expect(encodeJson([undefined, 1], { preserve:{ preserveUndefined:false } })).toBe('[null,1]');
	});

	test("encodeJson preserve.preserveUndefined true wraps every undefined including object keys", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:true } })).toBe('{"a":"Apple","b":{"$undefined":"undefined"}}');
	});

	test("encodeJson an empty preserve object behaves like the default (drops undefined object keys)", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{} })).toBe('{"a":"Apple"}');
	});

	test("encodeJson preserveUndefined string modes match their boolean/unspecified equivalents", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:"all" } })).toBe('{"a":"Apple","b":{"$undefined":"undefined"}}');
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:"none" } })).toBe('{"a":"Apple"}');
		expect(encodeJson([undefined, 1], { preserve:{ preserveUndefined:"none" } })).toBe('[null,1]');
		expect(encodeJson({ a:"Apple", b:undefined }, { preserve:{ preserveUndefined:"default" } })).toBe('{"a":"Apple"}');
		expect(encodeJson([undefined, 1], { preserve:{ preserveUndefined:"default" } })).toBe('[{"$undefined":"undefined"},1]');
	});

	test("encodeJson \"lossless\" preset wraps every undefined including object keys (do-everything, mirrors cleanJson's scrub)", () => {
		expect(encodeJson({ a:"Apple", b:undefined }, "lossless")).toBe('{"a":"Apple","b":{"$undefined":"undefined"}}');
		expect(encodeJson([undefined, 1], "lossless")).toBe('[{"$undefined":"undefined"},1]');
	});

	test("encodeJson default mode preserves undefined Set members (wrapped, not nulled)", () => {
		expect(encodeJson(new Set([undefined, "x"]))).toContain("$undefined");
	});

	test("encodeJson default mode preserves undefined Map entry values (wrapped, not nulled)", () => {
		expect(encodeJson(new Map([["k", undefined]]))).toContain("$undefined");
	});

	// per-type preserve flags — false falls back to raw JSON.stringify behavior for that type

	test("encodeJson preserveDate false serializes Date as its ISO string instead of { $date }", () => {
		expect(encodeJson({ d:date }, { preserve:{ preserveDate:false } })).toBe('{"d":"' + dateString + '"}');
	});

	test("encodeJson preserveBigInt false lets JSON.stringify throw on bigint", () => {
		expect(() => encodeJson({ b:1n }, { preserve:{ preserveBigInt:false } })).toThrow();
	});

	test("encodeJson preserveNumber false lets NaN become null and -0 become 0", () => {
		expect(encodeJson({ a:NaN, b:-0 }, { preserve:{ preserveNumber:false } })).toBe('{"a":null,"b":0}');
	});

	test("encodeJson preserveMap false serializes Map as {} instead of { $map }", () => {
		expect(encodeJson({ m:new Map([["k","v"]]) }, { preserve:{ preserveMap:false } })).toBe('{"m":{}}');
	});

	test("encodeJson preserveSet false serializes Set as {} instead of { $set }", () => {
		expect(encodeJson({ s:new Set(["v"]) }, { preserve:{ preserveSet:false } })).toBe('{"s":{}}');
	});

	test("encodeJson preserveBuffer false falls through to Buffer's native JSON form (not caught by the Uint8Array branch)", () => {
		expect(encodeJson({ b:Buffer.from("hi") }, { preserve:{ preserveBuffer:false } })).toBe('{"b":{"type":"Buffer","data":[104,105]}}');
	});

	test("encodeJson preserveUint8Array false serializes a plain Uint8Array as an index object", () => {
		expect(encodeJson({ u:new Uint8Array([104, 105]) }, { preserve:{ preserveUint8Array:false } })).toBe('{"u":{"0":104,"1":105}}');
	});

	test("encodeJson default preserves every type losslessly (no preserve option)", () => {
		expect(encodeJson({ d:date, b:1n })).toBe(JSON.stringify({ d:{ $date:dateString }, b:{ $bigint:"1" } }));
	});

	test("encodeJson default tracks shared references as { $ref }", () => {
		const shared = { id:1 };
		expect(encodeJson({ a:shared, b:shared })).toBe('{"a":{"id":1},"b":{"$ref":"a"}}');
	});

	test("encodeJson preserveRefs false duplicates shared references instead of encoding { $ref }", () => {
		const shared = { id:1 };
		expect(encodeJson({ a:shared, b:shared }, { preserve:{ preserveRefs:false } })).toBe('{"a":{"id":1},"b":{"id":1}}');
	});

	test("encodeJson preserveRefs false throws on circular references like JSON.stringify", () => {
		const circular:{ self?:unknown } = {};
		circular.self = circular;
		expect(() => encodeJson(circular, { preserve:{ preserveRefs:false } })).toThrow(TypeError);
	});

});
