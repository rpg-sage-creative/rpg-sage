import { describe, expect, test } from "vitest";
import { NamedCollection } from "../../../../build/sage-lib/sage/model/NamedCollection.js";

describe("NamedCollection", () => {

	test("from() builds a collection of named values", () => {
		const nc = NamedCollection.from([{ name: "a" }, { name: "b" }]);
		expect(nc).toHaveLength(2);
	});

	test("QUIRK #8: map() returns a SPARSE array of double length — new Array(length) pre-fills holes, then push appends the mapped values", () => {
		const nc = NamedCollection.from([{ name: "a" }, { name: "b" }]);
		const mapped = nc.map(v => v.name);
		expect(mapped).toHaveLength(4); // 2 leading holes + the 2 mapped values
		expect(mapped[2]).toBe("a");
		expect(mapped[3]).toBe("b");
		expect(0 in mapped).toBe(false); // a hole, not an undefined value
	});

	test("QUIRK #8: the holes serialize as null, masking the bug in JSON output", () => {
		const nc = NamedCollection.from([{ name: "a" }, { name: "b" }]);
		expect(JSON.stringify(nc.map(v => v.name))).toBe("[null,null,\"a\",\"b\"]");
	});

});