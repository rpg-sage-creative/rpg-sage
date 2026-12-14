import { describe, expect, test, vi } from "vitest";

// dice rolling flows through random-utils -> node:crypto with no injectable seam,
// so the workspace module is mocked to pop from a queue (falling back to real crypto).
const { rollQueue } = vi.hoisted(() => ({ rollQueue: [] as number[] }));
vi.mock("@rsc-utils/random-utils", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@rsc-utils/random-utils")>();
	return {
		...actual,
		rollDie: (sides:number) => rollQueue.length ? rollQueue.shift()! : actual.rollDie(sides),
		rollDice: (count:number, sides:number) => rollQueue.length ? Array.from({ length:count }, () => rollQueue.shift()!) : actual.rollDice(count, sides),
	};
});

import { Dice } from "../../../build/dice/dice/Dice.js";
import { DiceGroup } from "../../../build/dice/dice/DiceGroup.js";
import { DicePart } from "../../../build/dice/dice/DicePart.js";
import { DiceDropKeep, DiceDropKeepType } from "../../../build/dice/manipulate/DiceDropKeep.js";
import { DiceExplode } from "../../../build/dice/manipulate/DiceExplode.js";

const seeded = (...values: number[]) => { rollQueue.push(...values); };
const part = (args:any) => DicePart.create(args);

describe("DicePart", () => {

	test("create exposes count, sides and modifier getters", () => {
		const dp = part({ count:2, sides:6, modifier:1 });
		expect([ dp.count, dp.sides, dp.modifier ]).toEqual([ 2, 6, 1 ]);
	});

	test("an empty part reports isEmpty", () => {
		expect(part({}).isEmpty).toBe(true);
	});

	test("hasDie requires both a count and sides", () => {
		expect(part({ count:1, sides:6 }).hasDie).toBe(true);
		expect(part({ modifier:2 }).hasDie).toBe(false);
	});

	test("max and min account for count, sides and modifier", () => {
		const dp = part({ count:2, sides:6, modifier:1 });
		expect(dp.max).toBe(13); // 2*6 + 1
		expect(dp.min).toBe(3); // 2 + 1
	});

	test("DESIGN: a negative sign flips max and min toward zero", () => {
		const dp = part({ count:1, sides:6, sign:"-" });
		expect(dp.max).toBe(-1); // -smallest
		expect(dp.min).toBe(-6); // -biggest
	});

	test("total before rolling is just the modifier", () => {
		expect(part({ count:2, sides:6, modifier:1 }).total).toBe(1);
	});

	test("toDiceString renders the die and modifier", () => {
		expect(part({ count:2, sides:6, modifier:1 }).toDiceString()).toBe("2d6 1");
	});

	test("toDiceString omits a leading plus but keeps a leading minus", () => {
		expect(part({ count:1, sides:6 }).toDiceString(undefined, 0)).toBe("1d6");
		expect(part({ count:1, sides:6, sign:"-" }).toDiceString(undefined, 0)).toBe("- 1d6");
	});

	test("rebuilding from a toJSON'd core does not double-wrap manipulation", () => {
		const rebuilt = DicePart.fromCore(part({ count:1, sides:6, manipulation:[{ dropKeep:{ type:DiceDropKeepType.DropHighest, value:1 } }] }).toJSON());
		const dropKeep = rebuilt.manipulation[0]!.dropKeep;
		expect(dropKeep instanceof DiceDropKeep).toBe(true);
		expect((dropKeep as any).data instanceof DiceDropKeep).toBe(false);
		expect(dropKeep?.value).toBe(1);
	});

	test("token-parsed manipulation is wrapped once and serializes flat", () => {
		const groupPart = DiceGroup.parse("2d6kh1").children[0].children[0];
		const dropKeep = groupPart.manipulation[0]!.dropKeep;
		expect(dropKeep instanceof DiceDropKeep).toBe(true);
		expect((dropKeep as any).data instanceof DiceDropKeep).toBe(false);
		const serialized = JSON.stringify(groupPart.toJSON().manipulation);
		expect(serialized).not.toContain('"data"');
		expect(JSON.parse(serialized)[0].dropKeep).toMatchObject({ type:DiceDropKeepType.KeepHighest, value:1 });
	});

	test("composite manipulation elements wrap every field once", () => {
		const p = part({ count:1, sides:6, manipulation:[{ dropKeep:{ type:DiceDropKeepType.DropLowest, value:1 }, explode:{ alias:"x", type:1, value:6 } }] });
		const m = p.manipulation[0]!;
		expect(m.dropKeep instanceof DiceDropKeep).toBe(true);
		expect((m.dropKeep as any).data instanceof DiceDropKeep).toBe(false);
		expect(m.explode instanceof DiceExplode).toBe(true);
		expect((m.explode as any).data instanceof DiceExplode).toBe(false);
	});

	test("DESIGN: roll() re-rolls non-empty parts on every call — the RollTwice crit flows depend on it", () => {
		const p = part({ count:1, sides:6 });
		seeded(3);
		p.roll();
		expect(p.total).toBe(3);
		seeded(5);
		p.roll();
		expect(p.total).toBe(5); // a second independent roll, not the cached 3
	});

	test("DESIGN: roll() on an empty part initializes sortedRollData once, then skips", () => {
		const p = part({});
		expect(p.hasRolls).toBe(false);
		p.roll();
		expect(p.hasRolls).toBe(true);
		const data = p.sortedRollData;
		p.roll();
		expect(p.sortedRollData).toBe(data); // skipped — same reference
	});

	test("children getter tolerates cores without a children array", () => {
		const dice = Dice.fromCore({ objectType:"Dice", gameType:0, id:"1" } as any);
		expect(dice.children).toEqual([]);
		expect(dice.hasSecret).toBe(false);
		const group = DiceGroup.fromCore({ objectType:"DiceGroup", gameType:0, id:"2" } as any);
		expect(group.children).toEqual([]);
	});

	test("roll sums the seeded dice into total", () => {
		const dp = part({ count:2, sides:6 });
		seeded(3, 4);
		dp.roll();
		expect(dp.total).toBe(7);
		expect(dp.rollSum).toBe(7);
	});

	test("fixedRolls render parenthesized in toDiceString", () => {
		expect(part({ count:2, sides:6, fixedRolls:[3, 4] }).toDiceString()).toContain("(3,4)2d6");
	});

	test("fromCore rebuilds a part from its core", () => {
		const dp = DicePart.fromCore(part({ count:1, sides:20 }).toJSON());
		expect(dp.sides).toBe(20);
	});

	test("hasSecret reflects the secret flag in the description", () => {
		expect(part({ count:1, sides:6, description:"roll secret" }).hasSecret).toBe(true);
	});

	test("the core carries objectType DicePart", () => {
		expect(part({}).toJSON().objectType).toBe("DicePart");
	});

});

describe("Dice", () => {

	test("create wraps dice parts and rolls sum to a total", () => {
		const dice = Dice.create([ part({ count:1, sides:20 }) ] as any);
		seeded(15);
		dice.roll();
		expect(dice.total).toBe(15);
	});

	test("isD20 detects a d20 primary part", () => {
		expect(Dice.create([ part({ count:1, sides:20 }) ] as any).isD20).toBe(true);
		expect(Dice.create([ part({ count:1, sides:6 }) ] as any).isD20).toBe(false);
	});

	test("max and min sum across all parts", () => {
		const dice = Dice.create([ part({ count:1, sides:6 }), part({ modifier:2 }) ] as any);
		expect(dice.max).toBe(8); // 6 + 2
		expect(dice.min).toBe(3); // 1 + 2
	});

	test("an all-empty dice reports isEmpty", () => {
		expect(Dice.create([ part({}) ] as any).isEmpty).toBe(true);
	});

	test("primary is the first part with a die", () => {
		const dice = Dice.create([ part({ modifier:1 }), part({ count:1, sides:8 }) ] as any);
		expect(dice.primary?.sides).toBe(8);
	});

	test("toDiceString joins parts with spaces", () => {
		const dice = Dice.create([ part({ count:1, sides:20 }), part({ modifier:3 }) ] as any);
		expect(dice.toDiceString()).toBe("1d20 + 3");
	});

	test("toDiceString keeps a leading negative part's sign", () => {
		const dice = Dice.create([ part({ count:1, sides:6, sign:"-" }), part({ modifier:3 }) ] as any);
		expect(dice.toDiceString()).toBe("- 1d6 + 3");
	});

	test("grade is Unknown without a test", () => {
		expect(Dice.create([ part({ count:1, sides:20 }) ] as any).grade).toBe(0);
	});

	test("hasFixed detects fixed rolls", () => {
		expect(Dice.create([ part({ count:1, sides:6, fixedRolls:[3] }) ] as any).hasFixed).toBe(true);
	});

	test("toRollString renders the total with an arrow and dice breakdown", () => {
		const dice = Dice.create([ part({ count:1, sides:20 }) ] as any);
		seeded(15);
		dice.roll();
		expect(dice.toRollString()).toContain("⟵");
	});

	test("the core carries objectType Dice", () => {
		expect(Dice.create([] as any).toJSON().objectType).toBe("Dice");
	});

});

describe("DiceGroup", () => {

	test("parse splits a dice string into multiple Dice children", () => {
		const group = DiceGroup.parse("1d20+3 2d6") as any;
		expect(group.children).toHaveLength(2);
	});

	test("toDiceString brackets and semicolon-joins the children", () => {
		expect(DiceGroup.parse("1d20+3 2d6").toDiceString()).toBe("[1d20 + 3; 2d6]");
	});

	test("roll rolls every child", () => {
		const group = DiceGroup.parse("1d20") as any;
		seeded(15);
		group.roll();
		expect(group.children[0].total).toBe(15);
	});

	test("toRollString renders the total and arrow", () => {
		const group = DiceGroup.parse("1d20") as any;
		seeded(15);
		group.roll();
		expect(group.toRollString()).toContain("⟵");
	});

	test("primary surfaces the first child Dice with a die", () => {
		const group = DiceGroup.parse("1d20") as any;
		expect(group.primary).toBeDefined(); // a Dice, not a part
		expect(group.primary.primary?.sides).toBe(20); // its primary DicePart is the d20
	});

	test("create wraps Dice instances with a fresh id", () => {
		const dice = Dice.create([ part({ count:1, sides:6 }) ] as any);
		const group = DiceGroup.create([ dice ] as any);
		expect(group.children).toHaveLength(1);
		expect(typeof group.id).toBe("string");
	});

	test("the core carries objectType DiceGroup", () => {
		expect(DiceGroup.parse("1d6").toJSON().objectType).toBe("DiceGroup");
	});

	test("outputType and secretMethodType default to undefined", () => {
		const group = DiceGroup.parse("1d6") as any;
		expect(group.outputType).toBeUndefined();
		expect(group.secretMethodType).toBeUndefined();
	});

});
