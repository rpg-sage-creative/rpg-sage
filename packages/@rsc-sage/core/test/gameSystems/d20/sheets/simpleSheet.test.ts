import { describe, expect, test } from "vitest";
import { isStatsKey, statsToHtml } from "../../../../build/gameSystems/d20/sheets/simpleSheet.js";

type CharParam = Parameters<typeof statsToHtml>[0];

const abilityScores: Record<string, { valDefined: boolean; val?: number; valPipes?: boolean }> = {
	Strength: { valDefined: true, val: 16 },
	Dexterity: { valDefined: true, val: 14 },
	Constitution: { valDefined: true, val: 12 },
	Intelligence: { valDefined: true, val: 10 },
	Wisdom: { valDefined: true, val: 8 },
	Charisma: { valDefined: true, val: 15 },
};

const fullStats: Record<string, unknown> = {
	...abilityScores,
	"mod.Fortitude": { valDefined: true, val: 5, hasPipes: false },
	Reflex: { valDefined: true, val: 2, hasPipes: false },
	Will: { valDefined: true, val: -1, hasPipes: false },
	hp: { valDefined: true, val: 10, valKey: "hp", max: 20, maxPipes: false, valPipes: false },
};

const charWith = (stats: Record<string, unknown>, strings: Record<string, string | undefined> = {}) => ({
	getNumbers: (key: string) => stats[key] ?? { isEmpty: true },
	getString: (key: string) => strings[key],
	getKey: (key: string) => key === "hitPoints" ? "hp" : key,
	processTemplate: () => ({ value: undefined }),
}) as unknown as CharParam;

describe("simpleSheet (d20)", () => {

	describe("statsToHtml", () => {

		test("renders abilities, AC+saves, and HP for a full character", () => {
			const lines = statsToHtml(charWith(fullStats, { ac: "18" }));
			expect(lines).toEqual([
				"<b>Str</b> +3, <b>Dex</b> +2, <b>Con</b> +1, <b>Int</b> +0, <b>Wis</b> -1, <b>Cha</b> +2",
				"<b>AC</b> 18; <b>Fort</b> +5, <b>Ref</b> +2, <b>Will</b> -1",
				"<b>HP</b> 10/20",
			]);
		});

		test("ability scores convert to modifiers via calcStatModifierD20", () => {
			const lines = statsToHtml(charWith(fullStats, { ac: "18" }));
			expect(lines[0]).toContain("<b>Str</b> +3");
		});

		test("a missing ability renders the ?? (+?) placeholder", () => {
			const stats = { ...fullStats };
			delete stats.Intelligence;
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[0]).toContain("<b>Int</b> ?? (+?)");
		});

		test("an entirely empty character yields no lines", () => {
			expect(statsToHtml(charWith({}))).toEqual([]);
		});

		test("saves resolve through mod.<name>, then abbr, then name — first defined wins", () => {
			const stats = { ...fullStats };
			delete stats["mod.Fortitude"];
			// "Fort" (the abbr key) is present, so the fallback chain finds it
			stats.Fort = { valDefined: true, val: 7, hasPipes: false };
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[1]).toContain("<b>Fort</b> +7");
		});

		test("a save missing from every key form renders the +? placeholder", () => {
			const stats = { ...fullStats };
			delete stats["mod.Fortitude"];
			// neither "Fort" nor "Fortitude" exists
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[1]).toContain("<b>Fort</b> +?");
		});

		test("a missing save renders the +? placeholder", () => {
			const stats = { ...fullStats };
			delete stats["mod.Fortitude"];
			delete stats.Reflex;
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[1]).toContain("<b>Ref</b> +?");
		});

		test("AC alone renders without the saves half", () => {
			const stats = { ...fullStats };
			delete stats["mod.Fortitude"];
			delete stats.Reflex;
			delete stats.Will;
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[1]).toBe("<b>AC</b> 18");
		});

		test("QUIRK: saves read hasPipes while abilities read valPipes — a save with only hasPipes is piped", () => {
			const stats = { ...fullStats, "mod.Fortitude": { valDefined: true, val: 5, hasPipes: true, valPipes: false } };
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[1]).toContain("<b>Fort</b> ||+5||");
		});

		test("abilities honor valPipes", () => {
			const stats = { ...fullStats, Strength: { valDefined: true, val: 16, valPipes: true } };
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines[0]).toContain("<b>Str</b> ||+3||");
		});

		test("temp hp renders as a separate segment", () => {
			const stats = { ...fullStats, hp: { valDefined: true, val: 10, valKey: "hp", max: 20, tmp: 5, tmpKey: "tmp", valPipes: false } };
			const lines = statsToHtml(charWith(stats, { ac: "18" }));
			expect(lines).toContain("<b>HP</b> 10/20; <b>Temp HP</b> 5");
		});

		test("a processTemplate value wins over the generated hp line", () => {
			const char = {
				getNumbers: (key: string) => fullStats[key] ?? { isEmpty: true },
				getString: () => undefined,
				getKey: (key: string) => key === "hitPoints" ? "hp" : key,
				processTemplate: () => ({ value: "<b>HP</b> templated" }),
			} as unknown as CharParam;
			expect(statsToHtml(char)).toContain("<b>HP</b> templated");
		});

		test("coins render raw and simple forms when they differ", () => {
			const lines = statsToHtml(charWith({}, { "currency.raw": "10 gp, 5 sp", currency: "10gp 5sp" }));
			expect(lines).toEqual(["<b>Coins</b> 10 gp, 5 sp  <i>(10gp 5sp)</i>"]);
		});

		test("coins render once when raw and simple are equal", () => {
			const lines = statsToHtml(charWith({}, { "currency.raw": "10 gp", currency: "10 gp" }));
			expect(lines).toEqual(["<b>Coins</b> 10 gp"]);
		});

		test("no currency renders no coins line", () => {
			const lines = statsToHtml(charWith(fullStats, { ac: "18" }));
			expect(lines.some(line => line.includes("Coins"))).toBe(false);
		});

	});

	describe("isStatsKey", () => {

		test("accepts ability abbrs and full names, case-insensitively", () => {
			expect(isStatsKey("str")).toBe(true);
			expect(isStatsKey("STR")).toBe(true);
			expect(isStatsKey("strength")).toBe(true);
			expect(isStatsKey("Charisma")).toBe(true);
		});

		test("accepts saves and their mod. forms", () => {
			expect(isStatsKey("fort")).toBe(true);
			expect(isStatsKey("fortitude")).toBe(true);
			expect(isStatsKey("mod.will")).toBe(true);
		});

		test("accepts the ac/hp key family", () => {
			for (const key of ["ac", "hp", "maxhp", "hp.max", "temphp", "hp.temp", "hp.tmp"]) {
				expect(isStatsKey(key)).toBe(true);
			}
		});

		test("rejects unknown keys", () => {
			expect(isStatsKey("bogus")).toBe(false);
		});

		test("QUIRK: currency keys are rendered by statsToHtml but rejected here", () => {
			expect(isStatsKey("currency")).toBe(false);
			expect(isStatsKey("currency.raw")).toBe(false);
		});

	});

});