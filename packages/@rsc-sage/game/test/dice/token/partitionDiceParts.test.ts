import { describe, expect, test } from "vitest";
import { partitionDiceParts } from "../../../build/dice/token/partitionDiceParts.js";

// the function only reads hasDie / hasTest / sign, so lightweight stubs suffice
const part = (over:Partial<{c:number; s:number; t:boolean; sign:string}> = {}) => ({
	hasDie: !!(over.c && over.s),
	hasTest: !!over.t,
	sign: over.sign as any,
} as any);

describe("partitionDiceParts", () => {

	test("a new die without a sign starts a fresh group", () => {
		const groups = partitionDiceParts([ part({ c:1, s:20 }), part({ c:2, s:6 }) ]);
		expect(groups.map(group => group.length)).toEqual([ 1, 1 ]);
	});

	test("a modifier part joins the current group", () => {
		const groups = partitionDiceParts([ part({ c:1, s:20 }), part({ sign:"+", c:0 }) ]);
		expect(groups).toHaveLength(1);
		expect(groups[0]).toHaveLength(2);
	});

	test("the classic die + modifier + die splits into two groups", () => {
		const groups = partitionDiceParts([ part({ c:1, s:20 }), part({ sign:"+", c:0 }), part({ c:2, s:6 }) ]);
		expect(groups.map(group => group.length)).toEqual([ 2, 1 ]);
	});

	test("a second test part starts a new group", () => {
		const groups = partitionDiceParts([ part({ t:true }), part({ t:true }) ]);
		expect(groups.map(group => group.length)).toEqual([ 1, 1 ]);
	});

	test("an empty list yields no groups", () => {
		expect(partitionDiceParts([])).toEqual([]);
	});

	test("a leading modifier part still forms a group", () => {
		const groups = partitionDiceParts([ part({ sign:"+", c:0 }) ]);
		expect(groups).toHaveLength(1);
	});

	test("a die with a sign does not start a new group when one exists", () => {
		const groups = partitionDiceParts([ part({ c:1, s:20 }), part({ c:1, s:6, sign:"+" }) ]);
		expect(groups).toHaveLength(1); // the signed die joins the current group
	});

});
