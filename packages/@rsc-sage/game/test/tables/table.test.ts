import { beforeEach, describe, expect, test, vi } from "vitest";

// No injectable seam exists for dice/table randomness (all rolls flow through
// random-utils -> node:crypto, and vi.mock cannot intercept Node builtins), so the
// workspace module itself is mocked: rollDie/rollDice pop from a queue, falling back to
// real crypto when empty. This is the single deterministic chokepoint for every roll.
const { rollQueue } = vi.hoisted(() => ({ rollQueue: [] as number[] }));
vi.mock("@rsc-utils/random-utils", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@rsc-utils/random-utils")>();
	return {
		...actual,
		rollDie: (sides:number) => rollQueue.length ? rollQueue.shift()! : actual.rollDie(sides),
		rollDice: (count:number, sides:number) => rollQueue.length ? Array.from({ length:count }, () => rollQueue.shift()!) : actual.rollDice(count, sides),
	};
});

import { NextTableInfo, Table, TableItem, TableResultsItem } from "../../build/tables/table.js";

const seeded = (...values: number[]) => { rollQueue.push(...values); };

describe("Table", () => {

	beforeEach(() => {
		rollQueue.length = 0;
	});

	describe("construction", () => {

		test("name and items, next defaults to undefined", () => {
			const table = new Table("Colors", [ new TableItem(1,"red") ]);
			expect(table.name).toBe("Colors");
			expect(table.items).toHaveLength(1);
			expect(table.next).toBeUndefined();
		});

		test("name, items and an explicit next", () => {
			expect(new Table("T", [], "Next").next).toBe("Next");
		});

		test("missing items default to an empty array", () => {
			expect(new Table("Empty", undefined as any).items).toEqual([]);
		});

		test("an ITable object maps raw items through createTableItem", () => {
			const table = new Table({ name:"FromITable", next:undefined, items:[ { spread:2, label:"q" } as any ] });
			expect(table.name).toBe("FromITable");
			expect(table.items[0]).toBeInstanceOf(TableItem);
			expect(table.items[0].label).toBe("q");
		});

		test("an ITable object with no next yields undefined", () => {
			expect(new Table({ name:"N", items:[] } as any).next).toBeUndefined();
		});

		test("toString identifies the table by name", () => {
			expect(String(new Table("Named", []))).toBe("[object rpg.Table(Named)]");
		});

	});

	describe("registry", () => {

		test("getByName finds a registered table", () => {
			const table = new Table("Registered", []);
			expect(Table.getByName("Registered")).toBe(table);
		});

		test("getByName returns undefined for an unknown name", () => {
			expect(Table.getByName("NeverRegistered")).toBeUndefined();
		});

		test("rollByName rolls a registered table", () => {
			new Table("Rollable", [ new TableItem(1,"z") ]);
			seeded(1);
			expect(String(Table.rollByName("Rollable"))).toBe("[object TableResults(1)]");
		});

		test("rollByName returns undefined for an unknown name", () => {
			expect(Table.rollByName("NoSuchTable")).toBeUndefined();
		});

		test("re-registering the same name throws instead of silently overwriting", () => {
			new Table("DupName", []);
			expect(() => new Table("DupName", [])).toThrow(/Table "DupName" is already registered/);
		});

		test("unregister removes a table so the name can be reused", () => {
			new Table("TempName", []);
			expect(Table.getByName("TempName")).not.toBeUndefined();
			Table.unregister("TempName");
			expect(Table.getByName("TempName")).toBeUndefined();
			new Table("TempName", []);
			expect(Table.getByName("TempName")).not.toBeUndefined();
		});

	});

	describe("getItemByValue", () => {

		const table = new Table("Spread", [ new TableItem(1,"a"), new TableItem(2,"b") ]);

		test("resolves a value to the item whose cumulative spread first exceeds it", () => {
			expect(table.getItemByValue(1)?.label).toBe("a"); // 1 < spread 2
			expect(table.getItemByValue(2)?.label).toBe("b"); // 2 !< 2, then 2 < spread 4
			expect(table.getItemByValue(3)?.label).toBe("b"); // 3 < spread 4
		});

		test("values below 1 resolve to undefined instead of the first item", () => {
			expect(table.getItemByValue(0)).toBeUndefined();
			expect(table.getItemByValue(-1)).toBeUndefined();
		});

		test("returns undefined past the total spread", () => {
			expect(table.getItemByValue(4)).toBeUndefined();
		});

	});

	describe("getTotalSpread", () => {

		test("sums every item's spread", () => {
			expect(new Table("S", [ new TableItem(1,"a"), new TableItem(2,"b") ]).getTotalSpread()).toBe(3);
		});

		test("a single item returns its own spread (reduce without a seed)", () => {
			expect(new Table("One", [ new TableItem(5,"x") ]).getTotalSpread()).toBe(5);
		});

		test("an empty table has total spread 0", () => {
			expect(new Table("E", []).getTotalSpread()).toBe(0);
		});

	});

	describe("clone", () => {

		test("clone registers a copy under a derived name without clobbering the original", () => {
			const original = new Table("CloneSrc", [ new TableItem(1,"a") ]);
			const copy = original.clone();
			expect(copy).not.toBe(original);
			expect(copy.name).toBe("CloneSrc (clone)");
			expect(Table.getByName("CloneSrc")).toBe(original);
			expect(Table.getByName("CloneSrc (clone)")).toBe(copy);
			expect(original.clone("Custom Name").name).toBe("Custom Name");
		});

		test("clone throws when the target name duplicates an existing table", () => {
			const original = new Table("DupClone", [ new TableItem(1,"a") ]);
			expect(() => original.clone("DupClone")).toThrow(/Table "DupClone" is already registered/);
			const first = original.clone();
			expect(first.name).toBe("DupClone (clone)");
			expect(() => original.clone()).toThrow(/Table "DupClone \(clone\)" is already registered/);
		});

	});

	describe("roll", () => {

		test("rolls once by default, resolving each value to an item", () => {
			const table = new Table("R", [ new TableItem(1,"a"), new TableItem(2,"b") ]);
			seeded(3);
			const results = table.roll();
			expect(results.items.map(item => item.value)).toEqual([ 3 ]);
			expect(results.items.map(item => item.item?.label)).toEqual([ "b" ]);
		});

		test("rolls the requested count, filling results in roll order", () => {
			const table = new Table("R2", [ new TableItem(1,"a"), new TableItem(2,"b") ]);
			seeded(3, 1);
			expect(table.roll(2).items.map(item => item.item?.label)).toEqual([ "b", "a" ]);
		});

		test("results toString reports the item count", () => {
			const table = new Table("R3", [ new TableItem(1,"a") ]);
			seeded(1);
			expect(String(table.roll())).toBe("[object TableResults(1)]");
		});

		test("results carry the table and roll count", () => {
			const table = new Table("R4", [ new TableItem(1,"a") ]);
			seeded(1, 1);
			const results = table.roll(2);
			expect(results.table).toBe(table);
			expect(results.rolls).toBe(2);
		});

		test("a negative roll count yields no results (regression: infinite loop)", () => {
			const table = new Table("R5", [ new TableItem(1,"a") ]);
			expect(table.roll(-1).items).toEqual([]);
		});

		test("a total spread past the die cap yields undefined items instead of silently repeating the first item", () => {
			const table = new Table("R6", [ new TableItem(600,"x"), new TableItem(900,"y") ]);
			// rollDie returns 0 for sides > 1000, and value 0 no longer resolves to the first item
			const results = table.roll(2);
			expect(results.items.map(item => item.value)).toEqual([ 0, 0 ]);
			expect(results.items.map(item => item.item)).toEqual([ undefined, undefined ]);
		});

		test("an empty table yields undefined-item results instead of throwing", () => {
			const table = new Table("R7", []);
			// total spread 0 -> rollDie(0) returns 0 -> value below 1 resolves to no item
			const results = table.roll();
			expect(results.items.map(item => item.value)).toEqual([ 0 ]);
			expect(results.items.map(item => item.item)).toEqual([ undefined ]);
		});

	});

});

describe("TableItem", () => {

	test("spread and label constructor, text defaults to undefined", () => {
		const item = new TableItem(3,"lbl");
		expect(item.spread).toBe(3);
		expect(item.label).toBe("lbl");
		expect(item.text).toBeUndefined();
	});

	test("spread, label and text constructor", () => {
		const item = new TableItem(2,"lbl","txt");
		expect([ item.spread, item.label, item.text ]).toEqual([ 2, "lbl", "txt" ]);
	});

	test("the no-arg constructor yields a default item with derived spread 1", () => {
		const item = new TableItem();
		expect(item.spread).toBe(1); // same derivation as the empty-object form: 1 + high - low
		expect(item.label).toBeUndefined();
		expect(item.unique).toBe(false);
	});

	test("an empty object constructor derives spread 1 from the zeroed high/low", () => {
		const item = new TableItem({} as any);
		expect(item.spread).toBe(1); // spread stays 0 after the copy, so it becomes 1 + high - low
		expect(item.unique).toBe(false);
		expect(item.next).toBeUndefined();
	});

	test("an object constructor copies keys and derives spread from low/high when zero", () => {
		const item = new TableItem({ high:5, low:3 } as any);
		expect(item.spread).toBe(3); // 1 + high - low
		expect([ item.high, item.low ]).toEqual([ 5, 3 ]);
	});

	test("an object constructor keeps an explicit non-zero spread", () => {
		expect(new TableItem({ high:5, low:3, spread:9 } as any).spread).toBe(9);
	});

	test("min/max normalizes inverted and partial ranges before deriving spread", () => {
		const inverted = new TableItem({ high:3, low:5 } as any);
		expect([ inverted.low, inverted.high ]).toEqual([ 3, 5 ]);
		expect(inverted.spread).toBe(3); // 1 + 5 - 3
		const partial = new TableItem({ high:0, low:3 } as any);
		expect([ partial.low, partial.high ]).toEqual([ 0, 3 ]);
		expect(partial.spread).toBe(4); // 1 + 3 - 0
	});

	test("clone copies spread, label and text only", () => {
		const clone = new TableItem(3,"lbl","txt").clone();
		expect([ clone.spread, clone.label, clone.text ]).toEqual([ 3, "lbl", "txt" ]);
		expect(clone.unique).toBe(false);
	});

	test("toString shows spread, a range when high is set, and the label", () => {
		expect(String(new TableItem(2,"lbl","txt"))).toBe("2  lbl");
		expect(String(new TableItem({ high:5, low:3 } as any))).toBe("3 (3-5) undefined");
	});

	test("toString omits the range when high is zero", () => {
		expect(String(new TableItem(4))).toBe("4  undefined");
	});

});

describe("TableResultsItem", () => {

	beforeEach(() => {
		rollQueue.length = 0;
	});

	test("resolves its value to an item on the table", () => {
		const table = new Table("RI", [ new TableItem(1,"a","txt") ]);
		const result = new TableResultsItem(table, 1);
		expect(result.item?.label).toBe("a");
	});

	test("getUniqueLabels returns the resolved item's label", () => {
		const table = new Table("RI2", [ new TableItem(1,"a","txt") ]);
		expect(new TableResultsItem(table, 1).getUniqueLabels()).toEqual([ "a" ]);
	});

	test("toString reports value and label", () => {
		const table = new Table("RI3", [ new TableItem(1,"a") ]);
		expect(String(new TableResultsItem(table, 1))).toBe("1: a");
	});

	test("toString appends the child count when next resolves", () => {
		new Table("SubA", [ new TableItem(1,"s") ]);
		const main = new Table("MainA", [ new TableItem({ spread:1, label:"m", next:"SubA", nextDice:"1d4", nextTimes:"1" } as any) ]);
		seeded(1, 1); // dice total for the next-info times, then the sub-table roll
		expect(String(new TableResultsItem(main, 1))).toBe("1: m (+1)");
	});

	test("next resolution recurses into the referenced table", () => {
		new Table("SubB", [ new TableItem(1,"s") ]);
		const main = new Table("MainB", [ new TableItem({ spread:1, label:"m", next:"SubB", nextDice:"1d4", nextTimes:"1" } as any) ]);
		seeded(1, 1);
		const result = new TableResultsItem(main, 1);
		expect(result.items.map(item => item.item?.label)).toEqual([ "s" ]);
		expect(result.getUniqueLabels()).toEqual([ "m", "s" ]);
	});

	test("a next-table result with no label does not burn the dedup retries", () => {
		new Table("SubNullLabel", [ new TableItem(1) ]);
		const main = new Table("MainNullLabel", [ new TableItem({ spread:1, label:"m", next:"SubNullLabel", nextDice:"1d4" } as any) ]);
		seeded(2, ...Array.from({ length: 25 }, () => 1)); // times = 2; sub-rolls all hit the unlabeled item
		const result = new TableResultsItem(main, 1);
		expect(result.items).toHaveLength(2);
		expect(rollQueue.length).toBe(23); // one pass: 1 times roll + 2 sub-rolls; the old count burned all 10 retries
	});

	test("duplicate next-table labels trigger a re-roll until unique", () => {
		new Table("SubDup", [ new TableItem(1,"x"), new TableItem(1,"y") ]);
		const main = new Table("MainDup", [ new TableItem({ spread:1, label:"m", next:"SubDup", nextDice:"1d4" } as any) ]);
		seeded(2, 1, 1, 1, 2); // times = 2; first pass rolls x,x (duplicate), second pass rolls x,y
		const result = new TableResultsItem(main, 1);
		expect(result.items.map(item => item.item?.label)).toEqual([ "x", "y" ]);
		expect(rollQueue.length).toBe(0); // exactly two passes: 1 times roll + 2 + 2 sub-rolls
	});

	test("toHtmlString renders label and text cells", () => {
		const table = new Table("H", [ new TableItem(1,"a","txt") ]);
		const html = new TableResultsItem(table, 1).toHtmlString(0);
		expect(html).toContain("<td class='Label'>H</td>");
		expect(html).toContain("<td class='Text'>a<br/>txt</td>");
	});

	test("toHtmlString omits the text cell when text is undefined", () => {
		const table = new Table("H2", [ new TableItem(1,"a") ]);
		expect(new TableResultsItem(table, 1).toHtmlString(0)).not.toContain("<br/>");
	});

	test("toHtmlString indents with tab cells at a depth", () => {
		const table = new Table("H3", [ new TableItem(1,"a") ]);
		expect(new TableResultsItem(table, 1).toHtmlString(1)).toContain("<td class='Tab'>&#8627;</td>");
	});

	test("toHtmlString embeds the descriptor when set", () => {
		const table = new Table("H4", [ new TableItem(1,"a") ]);
		const result = new TableResultsItem(table, 1);
		result.descriptor = "note";
		expect(result.toHtmlString(0)).toContain("H4<br/>(note)");
	});

	test("an out-of-range value yields an undefined item without crashing toString or toHtmlString", () => {
		const table = new Table("RI4", [ new TableItem(2,"a") ]);
		const result = new TableResultsItem(table, 5);
		expect(result.item).toBeUndefined();
		expect(String(result)).toBe("5: ");
		expect(result.toHtmlString(0)).toContain("<td class='Text'>Item Missing!</td>");
	});

});

describe("NextTableInfo", () => {

	beforeEach(() => {
		rollQueue.length = 0;
	});

	test("parses pipe-separated targets, dice and times", () => {
		seeded(1, 1); // each item's dice roll total becomes its times
		const info = new NextTableInfo("A|B", "1d4|1d6", "2");
		expect(info.items.map(item => item.tableName)).toEqual([ "A", "B" ]);
	});

	test("DESIGN: times comes from rolling the dice, not the literal times string", () => {
		seeded(4);
		const info = new NextTableInfo("A", "1d6", "99");
		expect(info.items[0]!.times).toBe(4);
	});

	test("extracts a parenthesized descriptor from the target", () => {
		seeded(1);
		const info = new NextTableInfo("A(sub)", "1d4");
		expect(info.items[0]!.descriptor).toBe("sub");
		expect(info.items[0]!.tableName).toBe("A");
	});

	test("a leading minus on times subtracts the second item's count from the first", () => {
		seeded(1, 1); // both dice roll 1 -> times 1 each; neg subtracts item[1] from item[0]
		const info = new NextTableInfo("A|B", "1d4|1d4", "-2");
		expect(info.items.map(item => item.times)).toEqual([ 0, 1 ]);
	});

	test("subtraction below zero clamps times to 0 and rolls nothing from that table (regression: infinite loop)", () => {
		new Table("NegA", [ new TableItem(1,"a") ]);
		new Table("NegB", [ new TableItem(1,"b") ]);
		seeded(1, 3, 1, 1, 1); // items[0] rolls 1, items[1] rolls 3 -> times clamped to 0 after subtraction; then three NegB rolls
		const info = new NextTableInfo("NegA|NegB", "1d4|1d4", "-2");
		expect(info.items.map(item => item.times)).toEqual([ 0, 3 ]);
		expect(info.roll().map(result => result.item?.label)).toEqual([ "b", "b", "b" ]);
	});

	test("QUIRK: a target with no dice string throws while parsing the empty die", () => {
		expect(() => new NextTableInfo("A")).toThrow(/reading 'roll'/);
	});

	test("times still rolls from the dice when no times string is given", () => {
		seeded(2);
		expect(new NextTableInfo("A", "1d4").items[0]!.times).toBe(2);
	});

	test("roll throws a descriptive error for an unregistered table name", () => {
		seeded(1); // times = 1; roll() throws at the lookup before rolling any results
		const info = new NextTableInfo("Missing Table", "1d6");
		expect(() => info.roll()).toThrow(/Table "Missing Table" is not registered/);
	});

});
