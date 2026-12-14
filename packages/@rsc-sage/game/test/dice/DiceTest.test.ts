import { describe, expect, test } from "vitest";
import { DiceTest, DiceTestType, parseDiceTestType } from "../../build/dice/DiceTest.js";

const data = (type:DiceTestType, value:number) => ({ hidden:false, type, value });

describe("parseDiceTestType", () => {

	test("maps operator symbols and words to test types", () => {
		expect(parseDiceTestType(">")).toBe(DiceTestType.GreaterThan);
		expect(parseDiceTestType("gt")).toBe(DiceTestType.GreaterThan);
		expect(parseDiceTestType(">=")).toBe(DiceTestType.GreaterThanOrEqual);
		expect(parseDiceTestType("gteq")).toBe(DiceTestType.GreaterThanOrEqual);
		expect(parseDiceTestType("<")).toBe(DiceTestType.LessThan);
		expect(parseDiceTestType("=")).toBe(DiceTestType.Equal);
	});

	test("DESIGN: an equals sign is normalized before matching", () => {
		expect(parseDiceTestType("==")).toBe(DiceTestType.Equal);
	});

	test("unknown and nil parse to None", () => {
		expect(parseDiceTestType("x")).toBe(DiceTestType.None);
		expect(parseDiceTestType(undefined)).toBe(DiceTestType.None);
	});

});

describe("DiceTest", () => {

	test("GreaterThan compares strictly above the value", () => {
		const test = new DiceTest(data(DiceTestType.GreaterThan, 5));
		expect(test.test(6)).toBe(true);
		expect(test.test(5)).toBe(false);
	});

	test("GreaterThanOrEqual includes the boundary", () => {
		const test = new DiceTest(data(DiceTestType.GreaterThanOrEqual, 5));
		expect(test.test(5)).toBe(true);
		expect(test.test(4)).toBe(false);
	});

	test("LessThan compares strictly below the value", () => {
		expect(new DiceTest(data(DiceTestType.LessThan, 5)).test(4)).toBe(true);
		expect(new DiceTest(data(DiceTestType.LessThan, 5)).test(5)).toBe(false);
	});

	test("Equal matches the exact value", () => {
		expect(new DiceTest(data(DiceTestType.Equal, 5)).test(5)).toBe(true);
		expect(new DiceTest(data(DiceTestType.Equal, 5)).test(6)).toBe(false);
	});

	test("an empty test reports isEmpty", () => {
		expect(new DiceTest().isEmpty).toBe(true);
	});

	test("toString renders a leading space and the value", () => {
		expect(String(new DiceTest(data(DiceTestType.GreaterThanOrEqual, 10)))).toBe(" 10");
	});

	test("an empty test stringifies to empty", () => {
		expect(String(new DiceTest())).toBe("");
	});

	test("populated data is not empty", () => {
		expect(new DiceTest(data(DiceTestType.Equal, 3)).isEmpty).toBe(false);
	});

	test("the type and value getters expose the data", () => {
		const test = new DiceTest(data(DiceTestType.LessThan, 2));
		expect(test.type).toBe(DiceTestType.LessThan);
		expect(test.value).toBe(2);
	});

});

describe("DiceTest.parseData", () => {

	const token = (alias:string, value:string) => ({ key:"test", matches:[alias, value], token:`${alias} ${value}` } as any);

	test("a bare value parses with hidden false", () => {
		expect(DiceTest.parseData(token("gte", "10"))).toEqual({ type:DiceTestType.GreaterThanOrEqual, value:10, hidden:false, alias:">=" });
	});

	test("a bare piped value parses as hidden", () => {
		expect(DiceTest.parseData(token("gt", "||5||"))).toEqual({ type:DiceTestType.GreaterThan, value:5, hidden:true, alias:">" });
	});

	test("a parenthesized value parses to its number, not zero", () => {
		expect(DiceTest.parseData(token("gte", "(10)"))).toEqual({ type:DiceTestType.GreaterThanOrEqual, value:10, hidden:false, alias:">=" });
	});

	test("a parenthesized piped value stays hidden with its number", () => {
		expect(DiceTest.parseData(token("gt", "( ||5|| )"))).toEqual({ type:DiceTestType.GreaterThan, value:5, hidden:true, alias:">" });
	});

	test("parenthesized values tolerate inner spaces", () => {
		expect(DiceTest.parseData(token("eq", "( 7 )"))).toEqual({ type:DiceTestType.Equal, value:7, hidden:false, alias:"=" });
	});

	test("end-to-end: the real test regex feeds parenthesized values through parseData", () => {
		const match = DiceTest.getParsers().test.exec("attack gte (10)")!;
		const parsed = DiceTest.parseData({ key:"test", matches:match.slice(1), token:match[0] } as any);
		expect(parsed).toEqual({ type:DiceTestType.GreaterThanOrEqual, value:10, hidden:false, alias:">=" });
	});

});

describe("DiceTest.fromTarget", () => {

	enum NumericTargetEnum { Ac = 1, DC = 2 }
	const constObjectTarget = { ac: 1, dc: 2 };

	test("converts via a numeric enum (reverse-mapped keys)", () => {
		expect(DiceTest.fromTarget({ type:1, value:15, hidden:false } as any, NumericTargetEnum, DiceTestType.GreaterThanOrEqual))
			.toMatchObject({ type:DiceTestType.GreaterThanOrEqual, value:15, alias:"ac" });
	});

	test("converts via a const-object enum (string keys — the EnumLike contract)", () => {
		expect(DiceTest.fromTarget({ type:2, value:10, hidden:true } as any, constObjectTarget, DiceTestType.LessThanOrEqual))
			.toMatchObject({ type:DiceTestType.LessThanOrEqual, value:10, hidden:true, alias:"dc" });
	});

	test("resolves a string-typed data.type case-insensitively", () => {
		expect(DiceTest.fromTarget({ type:"DC", value:12, hidden:false } as any, constObjectTarget, DiceTestType.GreaterThan))
			.toMatchObject({ type:DiceTestType.GreaterThan, value:12, alias:"dc" });
		expect(DiceTest.fromTarget({ type:"AC", value:9, hidden:false } as any, NumericTargetEnum, DiceTestType.Equal))
			.toMatchObject({ type:DiceTestType.Equal, value:9, alias:"ac" });
	});

	test("prefers a parseable alias over the enum lookup", () => {
		expect(DiceTest.fromTarget({ type:1, value:7, hidden:false, alias:"lt" } as any, constObjectTarget, DiceTestType.Equal))
			.toMatchObject({ type:DiceTestType.LessThan, value:7 });
	});

	test("returns undefined for a type outside the enum — no shape passthrough", () => {
		expect(DiceTest.fromTarget({ type:99, value:5 } as any, constObjectTarget, DiceTestType.Equal)).toBeUndefined();
	});

	test("returns undefined for null/undefined data", () => {
		expect(DiceTest.fromTarget(null, constObjectTarget, DiceTestType.Equal)).toBeUndefined();
		expect(DiceTest.fromTarget(undefined, constObjectTarget, DiceTestType.Equal)).toBeUndefined();
	});

});
