import type { Snowflake } from "@rsc-utils/id-utils";
import { describe, expect, test } from "vitest";
import { parseIds, toChannelMention, toRoleMention, toUserMention } from "../../build/index.js";

const snowflake = (value: string) => value as Snowflake;

const channelIds = ["1234567890222222", "1234567890222233", "1234567890222244"].map(snowflake);
const roleIds = ["1234567890333333", "1234567890333344", "1234567890333355"].map(snowflake);
const userIds = ["1234567890111111", "1234567890111122", "1234567890111133"].map(snowflake);
const rawIds = ["1234567890444444", "1234567890444455", "1234567890444466"].map(snowflake);
const invalid = ["a1234567890555555a", "a1234567890555566a", "a1234567890555577a"];

function buildContent(): string {
	let content = "";
	for (let i = 0; i < invalid.length; i++) {
		content += ` ${toChannelMention(channelIds[i])} \n ${toUserMention(userIds[i])} ${toRoleMention(roleIds[i])} \n ${rawIds[i]} ${invalid[i]} `;
	}
	return content;
}

const collection = (items: Snowflake[]) => ({ map: (fn: (item:{ id:Snowflake }) => unknown) => items.map(id => fn({ id })) });

function makeMessage(content: string, mentions?: { channels?:Snowflake[]; roles?:Snowflake[]; users?:Snowflake[] }) {
	return { content, mentions:{ channels:collection(mentions?.channels ?? []), roles:collection(mentions?.roles ?? []), users:collection(mentions?.users ?? []) } };
}

describe("parse", () => {
	describe("parseIds", () => {
		const content = buildContent();

		describe("from content strings", () => {
			test("channel mentions are collected", () => {
				expect(parseIds(content, "channel")).toEqual(channelIds);
			});

			test("role mentions are collected", () => {
				expect(parseIds(content, "role")).toEqual(roleIds);
			});

			test("user mentions are collected", () => {
				expect(parseIds(content, "user")).toEqual(userIds);
			});

			test("QUIRK: raw snowflakes are only included when includeRaw is set", () => {
				expect(parseIds(content, "user")).not.toContain(rawIds[0]);
			});

			test("QUIRK: includeRaw adds every 16+ digit run in the content, even inside mention markup", () => {
				const expected = [
					...userIds,
					channelIds[0], roleIds[0], rawIds[0],
					channelIds[1], roleIds[1], rawIds[1],
					channelIds[2], roleIds[2], rawIds[2]
				];
				expect(parseIds(content, "user", true)).toEqual(expected);
			});

			test("QUIRK: ids wrapped in letters are rejected by the word-boundary raw regex", () => {
				const results = parseIds(content, "user", true);
				invalid.forEach(value => expect(results).not.toContain(value));
			});

			test("channel urls parse alongside channel mentions", () => {
				const text = `!pc auto on https://discord.com/channels/963531189254238278/978785150357864538`;
				expect(parseIds(text, "channel")).toEqual(["978785150357864538"] as Snowflake[]);
			});

			test("duplicates collapse to one entry", () => {
				const mention = toChannelMention(channelIds[0]);
				expect(parseIds(`${mention} ${mention}`, "channel")).toEqual([channelIds[0]]);
			});

			test("QUIRK: nil snowflakes are filtered out, so a mention of all-zeros yields nothing", () => {
				expect(parseIds(toChannelMention(snowflake("0".repeat(16))) ?? "", "channel")).toEqual([]);
			});

			test("empty content yields an empty array", () => {
				expect(parseIds("", "channel")).toEqual([]);
			});

			test("QUIRK: undefined content throws instead of degrading to nil", () => {
				expect(() => parseIds(undefined as any, "channel")).toThrow(/reading 'content'/);
			});

			test("QUIRK: a message without mentions collections throws on the missing key", () => {
				expect(() => parseIds({ content:"hi" } as any, "user")).toThrow(/reading 'users'/);
			});

			test("QUIRK: an empty mentions collection throws when the key is absent", () => {
				expect(() => parseIds({ content:"hi", mentions:{} } as any, "user")).toThrow(/reading 'map'/);
			});
		});

		describe("from messages", () => {
			test("mentioned channels come from the mentions collection", () => {
				const message = makeMessage(`see ${toChannelMention(channelIds[0])}`, { channels:[channelIds[1]] });
				expect(parseIds(message as any, "channel")).toEqual([channelIds[0], channelIds[1]]);
			});

			test("mentioned users come from the mentions collection", () => {
				const message = makeMessage("no mentions here", { users:[userIds[0]] });
				expect(parseIds(message as any, "user")).toEqual([userIds[0]]);
			});

			test("mentioned roles come from the mentions collection", () => {
				const message = makeMessage("no mentions here", { roles:[roleIds[0]] });
				expect(parseIds(message as any, "role")).toEqual([roleIds[0]]);
			});

			test("collection ids dedupe against content mentions", () => {
				const message = makeMessage(toUserMention(userIds[0]) ?? "", { users:[userIds[0]] });
				expect(parseIds(message as any, "user")).toEqual([userIds[0]]);
			});

			test("includeRaw adds raw snowflakes from message content", () => {
				const message = makeMessage(`${toChannelMention(channelIds[0])} raw ${rawIds[0]}`, { channels:[channelIds[0]] });
				expect(parseIds(message as any, "channel", true)).toEqual([channelIds[0], rawIds[0]]);
			});

			test("message mentions without any content still yield collection ids", () => {
				const message = makeMessage("", { channels:[channelIds[2]] });
				expect(parseIds(message as any, "channel")).toEqual([channelIds[2]]);
			});
		});

		describe("ordering", () => {
			test("content mentions precede urls, which precede collection ids and raws", () => {
				const message = makeMessage(`${toUserMention(userIds[0])} raw ${rawIds[0]}`, { users:[userIds[1]] });
				expect(parseIds(message as any, "user", true)).toEqual([userIds[0], userIds[1], rawIds[0]]);
			});

			test("channel mentions appear before channel urls in content", () => {
				const text = `${toChannelMention(channelIds[0])} https://discord.com/channels/963531189254238278/978785150357864538`;
				expect(parseIds(text, "channel")).toEqual([channelIds[0], "978785150357864538"]);
			});
		});
	});
});
