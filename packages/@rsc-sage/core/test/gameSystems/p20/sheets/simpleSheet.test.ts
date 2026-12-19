import { describe, expect, test } from "vitest";
import { isStatsKey, statsToHtml } from "../../../../build/gameSystems/p20/sheets/simpleSheet.js";

type CharParam = Parameters<typeof statsToHtml>[0];

const fullStats: Record<string, unknown> = {
	Str: { valDefined: true, val: 3, valPipes: false },
	"mod.Dexterity": { valDefined: true, val: 2, valPipes: false },
	Constitution: { valDefined: true, val: 12, valPipes: false },
	"mod.Fortitude": { valDefined: true, val: 5, hasPipes: false },
	hp: { valDefined: true, val: 10, valKey: "hp", max: 20, maxPipes: false, valPipes: false },
};

const charWith = (stats: Record<string, unknown>, strings: Record<string, string | undefined> = {}, conditions?: string[]) => ({
	getNumbers: (key: string) => stats[key] ?? { isEmpty: true },
	getString: (key: string) => strings[key],
	getKey: (key: string) => key === "hitPoints" ? "hp" : key,
	processTemplate: () => ({ value: undefined }),
	getStringArray: (key: string) => key === "conditions" ? conditions : undefined,
}) as unknown as CharParam;

describe("simpleSheet (p20)", () => {

	describe("statsToHtml", () => {

		test("renders abilities, AC+saves+classDC, HP, and conditions for a full character", () => {
			const lines = statsToHtml(charWith(fullStats, { ac: "18", classDC: "20" }, ["frightened 1", "enfeebled"]));
			expect(lines).toEqual([
				"<b>Str</b> +3, <b>Dex</b> +2, <b>Con</b> +1, <b>Int</b> +?, <b>Wis</b> +?, <b>Cha</b> +?",
				"<b>AC</b> 18; <b>Fort</b> +5, <b>Ref</b> +?, <b>Will</b> +?; <b>Class DC</b> 20",
				"<b>HP</b> 10/20",
				"<b>Conditions</b> frightened 1, enfeebled",
			]);
		});

		test("abilities prefer the modifier form (Str / mod.Dexterity) over scores", () => {
			const lines = statsToHtml(charWith(fullStats, {}));
			expect(lines[0]).toContain("<b>Str</b> +3");
			expect(lines[0]).toContain("<b>Dex</b> +2");
		});

		test("abilities fall back to the raw score converted via calcStatModifierD20", () => {
			const stats = { ...fullStats };
			delete stats.Str;
			stats.Strength = { valDefined: true, val: 16, valPipes: false };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines[0]).toContain("<b>Str</b> +3");
		});

		test("abilities missing from every key form render the +? placeholder", () => {
			const stats = { Constitution: { valDefined: true, val: 12, valPipes: false } };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines[0]).toBe("<b>Str</b> +?, <b>Dex</b> +?, <b>Con</b> +1, <b>Int</b> +?, <b>Wis</b> +?, <b>Cha</b> +?");
		});

		test("QUIRK: an entirely empty character yields [''] — acSavesDcToHtml joins nothing into an empty string and the filter only drops undefined (the d20 sheet yields [])", () => {
			expect(statsToHtml(charWith({}, {}))).toEqual([""]);
		});

		test("QUIRK: the empty AC/saves/DC line survives even when abilities render", () => {
			const stats = { Constitution: { valDefined: true, val: 12, valPipes: false } };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines).toEqual([lines[0], ""]);
		});

		test("ability pipes honor valPipes", () => {
			const stats = { ...fullStats, Str: { valDefined: true, val: 3, valPipes: true } };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines[0]).toContain("<b>Str</b> ||+3||");
		});

		test("saves resolve through mod.<name>, then abbr, then name", () => {
			const stats = { ...fullStats };
			delete stats["mod.Fortitude"];
			stats.Fort = { valDefined: true, val: 7, hasPipes: false };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines[1]).toContain("<b>Fort</b> +7");
		});

		test("class DC renders only when present", () => {
			const withDc = statsToHtml(charWith(fullStats, { classDC: "20" }));
			expect(withDc[1]).toContain("<b>Class DC</b> 20");
			const withoutDc = statsToHtml(charWith(fullStats, {}));
			expect(withoutDc[1]).not.toContain("Class DC");
		});

		test("temp hp renders as a separate segment", () => {
			const stats = { ...fullStats, hp: { valDefined: true, val: 10, valKey: "hp", max: 20, tmp: 5, tmpKey: "tmp", valPipes: false } };
			const lines = statsToHtml(charWith(stats, {}));
			expect(lines).toContain("<b>HP</b> 10/20; <b>Temp HP</b> 5");
		});

		test("coins render raw and simple forms when they differ", () => {
			const lines = statsToHtml(charWith({}, { "currency.raw": "10 gp, 5 sp", currency: "10gp 5sp" }));
			expect(lines).toContain("<b>Coins</b> 10 gp, 5 sp <i>(10gp 5sp)</i>");
		});

		test("QUIRK: the p20 coins line uses a single space before the italic form (the d20 sheet uses two)", () => {
			const lines = statsToHtml(charWith({}, { "currency.raw": "10 gp, 5 sp", currency: "10gp 5sp" }));
			expect(lines.find(l => l.includes("Coins"))).toContain("sp <i>(");
		});

		test("coins render once when raw and simple are equal", () => {
			const lines = statsToHtml(charWith({}, { "currency.raw": "10 gp", currency: "10 gp" }));
			expect(lines).toContain("<b>Coins</b> 10 gp");
		});

		test("conditions render only when the array is non-empty", () => {
			expect(statsToHtml(charWith({}, {}, [])).some(l => l.includes("Conditions"))).toBe(false);
			expect(statsToHtml(charWith({}, {}, undefined)).some(l => l.includes("Conditions"))).toBe(false);
		});

	});

	describe("isStatsKey", () => {

		test("accepts ability abbrs, keys, and mod. forms", () => {
			expect(isStatsKey("str")).toBe(true);
			expect(isStatsKey("STR")).toBe(true);
			expect(isStatsKey("strength")).toBe(true);
			expect(isStatsKey("mod.strength")).toBe(true);
		});

		test("accepts saves and their mod. forms", () => {
			expect(isStatsKey("fort")).toBe(true);
			expect(isStatsKey("mod.will")).toBe(true);
		});

		test("accepts the ac/hp key family", () => {
			for (const key of ["ac", "hp", "maxhp", "hp.max", "temphp", "hp.temp", "hp.tmp"]) {
				expect(isStatsKey(key)).toBe(true);
			}
		});

		test("accepts both valued and toggled conditions", () => {
			expect(isStatsKey("frightened")).toBe(true);
			expect(isStatsKey("blinded")).toBe(true);
		});

		test("rejects unknown keys", () => {
			expect(isStatsKey("bogus")).toBe(false);
		});

		test("QUIRK: classDC and currency keys are rendered by statsToHtml but rejected here", () => {
			expect(isStatsKey("classdc")).toBe(false);
			expect(isStatsKey("currency")).toBe(false);
			expect(isStatsKey("currency.raw")).toBe(false);
		});

		test("QUIRK: the misspelling 'stupified' is accepted while the correct 'stupefied' is not", () => {
			expect(isStatsKey("stupified")).toBe(true);
			expect(isStatsKey("stupefied")).toBe(false);
		});

	});

});