import { describe, expect, test } from "vitest";
import { replaceTableMentions } from "../../../../../../build/sage-lib/sage/commands/dialog/chat/replaceTableMentions.js";

const SF1 = "123456789012345678";
const SF2 = "234567890123456789";
const SF3 = "345678901234567890";

type Args = Parameters<typeof replaceTableMentions>[1];
// toUserMention only reads a 16+ digit id off the member — plain {id} stubs suffice
const members = (...ids: string[]) => ids.map(id => ({ id })) as unknown as Args["gameMasters"];

describe("replaceTableMentions", () => {

	test("@gm expands to the GameMasters mention list", () => {
		expect(replaceTableMentions("@gm hello", { gameMasters: members(SF1) })).toBe(`@GameMasters (<@${SF1}>) hello`);
	});

	test("@pc expands to the Players mention list", () => {
		expect(replaceTableMentions("@pc hello", { players: members(SF3) })).toBe(`@Players (<@${SF3}>) hello`);
	});

	test("@table expands to everyone (gms then players)", () => {
		expect(replaceTableMentions("@table roll", { gameMasters: members(SF1, SF2), players: members(SF3) }))
			.toBe(`@Table (<@${SF1}>, <@${SF2}>, <@${SF3}>) roll`);
	});

	test("both groups expand in one pass", () => {
		expect(replaceTableMentions("@pc and @gm", { gameMasters: members(SF1, SF2), players: members(SF3) }))
			.toBe(`@Players (<@${SF3}>) and @GameMasters (<@${SF1}>, <@${SF2}>)`);
	});

	test("plural and alias forms match (@gms, @players, @party)", () => {
		expect(replaceTableMentions("@gms hi", { gameMasters: members(SF1) })).toBe(`@GameMasters (<@${SF1}>) hi`);
		expect(replaceTableMentions("@players hi", { players: members(SF3) })).toBe(`@Players (<@${SF3}>) hi`);
		expect(replaceTableMentions("@party hi", { players: members(SF3) })).toBe(`@Players (<@${SF3}>) hi`);
	});

	test("already-expanded content is left alone (idempotent)", () => {
		const expanded = `@GameMasters (<@${SF1}>) hello`;
		expect(replaceTableMentions(expanded, { gameMasters: members(SF1) })).toBe(expanded);
	});

	test("QUIRK: only the FIRST match per group is replaced — a second @gm stays literal", () => {
		expect(replaceTableMentions("@gm @gm", { gameMasters: members(SF1) })).toBe(`@GameMasters (<@${SF1}>) @gm`);
	});

	test("a custom mention prefix replaces the @ forms and ignores plain @", () => {
		expect(replaceTableMentions("$gm hello", { gameMasters: members(SF1), mentionPrefix: "$" })).toBe(`@GameMasters (<@${SF1}>) hello`);
		expect(replaceTableMentions("@gm hello", { gameMasters: members(SF1), mentionPrefix: "$" })).toBe("@gm hello");
	});

	test("no members means no replacements", () => {
		expect(replaceTableMentions("@gm hello", {})).toBe("@gm hello");
	});

	test("content without mentions passes through", () => {
		expect(replaceTableMentions("nothing here", { gameMasters: members(SF1) })).toBe("nothing here");
	});

});