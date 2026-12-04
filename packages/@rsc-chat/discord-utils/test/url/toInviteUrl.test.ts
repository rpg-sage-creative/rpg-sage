import { describe, expect, test } from "vitest";
import { toInviteUrl } from "../../build/index.js";

type InviteFake = Record<string, unknown>;

function createGuild(...invites: InviteFake[]) {
	return { invites: { cache: { find: (predicate: (invite: InviteFake) => boolean) => invites.find(predicate) } } };
}

const eligible = { url: "https://discord.gg/alpha", channel: { isTextBased: () => true } };

describe("url", () => {
	describe("toInviteUrl", () => {
		test("an eligible invite produces its url", () => {
			expect(toInviteUrl(createGuild(eligible) as never)).toBe("https://discord.gg/alpha");
		});

		test("an empty cache produces undefined", () => {
			expect(toInviteUrl(createGuild() as never)).toBeUndefined();
		});

		test("the first eligible invite wins", () => {
			const second = { ...eligible, url: "https://discord.gg/beta" };
			expect(toInviteUrl(createGuild(eligible, second) as never)).toBe("https://discord.gg/alpha");
		});

		test("an invite in a non-text channel is skipped", () => {
			const invite = { ...eligible, channel: { isTextBased: () => false } };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("QUIRK: an invite without a channel is skipped by the optional chain", () => {
			const invite = { url: "https://discord.gg/alpha" };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("an invite for a scheduled event is skipped", () => {
			const invite = { ...eligible, guildScheduledEvent: {} };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("an expiring invite is skipped", () => {
			const invite = { ...eligible, maxAge: 3600 };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("QUIRK: maxAge of zero means never expires and stays eligible", () => {
			const invite = { ...eligible, maxAge: 0 };
			expect(toInviteUrl(createGuild(invite) as never)).toBe("https://discord.gg/alpha");
		});

		test("an invite with maxUses is skipped", () => {
			const invite = { ...eligible, maxUses: 1 };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("QUIRK: maxUses of zero means unlimited and stays eligible", () => {
			const invite = { ...eligible, maxUses: 0 };
			expect(toInviteUrl(createGuild(invite) as never)).toBe("https://discord.gg/alpha");
		});

		test("an invite for a stage instance is skipped", () => {
			const invite = { ...eligible, stageInstance: {} };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("an invite targeting an application is skipped", () => {
			const invite = { ...eligible, targetApplication: {} };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("an invite targeting a user is skipped", () => {
			const invite = { ...eligible, targetUser: {} };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("an invite with a targetType is skipped", () => {
			const invite = { ...eligible, targetType: 1 };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("a temporary invite is skipped", () => {
			const invite = { ...eligible, temporary: true };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("QUIRK: an eligible invite without a url produces undefined", () => {
			const invite = { channel: { isTextBased: () => true } };
			expect(toInviteUrl(createGuild(invite) as never)).toBeUndefined();
		});

		test("ineligible invites are skipped until an eligible one is found", () => {
			const expired = { ...eligible, url: "https://discord.gg/expired", maxAge: 60 };
			expect(toInviteUrl(createGuild(expired, eligible) as never)).toBe("https://discord.gg/alpha");
		});

		test("null produces undefined", () => {
			expect(toInviteUrl(null as never)).toBeUndefined();
		});

		test("QUIRK: a thrown lookup is caught and produces undefined", () => {
			const guild = { get invites() { throw new Error("no cache"); } };
			expect(toInviteUrl(guild as never)).toBeUndefined();
		});

		test("QUIRK: a guild without invites is caught and produces undefined", () => {
			expect(toInviteUrl({} as never)).toBeUndefined();
		});

		test("QUIRK: a find that returns a non-invite truthy value still reads its url", () => {
			const guild = { invites: { cache: { find: () => ({ url: 123 }) } } };
			expect(toInviteUrl(guild as never)).toBe(123);
		});
	});
});
