import { describe, expect, test } from "vitest";
import { isDiscordAttachmentCdnUrl } from "../../build/index.js";

const cdn = "https://cdn.discordapp.com/attachments/1140421024777781340/1141450682545745930/opal.png?ex=1&is=abc&hm=def";
const media = "https://media.discordapp.net/attachments/1140421024777781340/1141450682545745930/opal.png?ex=1&is=abc&hm=def";

describe("url", () => {
	describe("isDiscordAttachmentCdnUrl", () => {
		test("a cdn attachment url with ex, is and hm params qualifies", () => {
			expect(isDiscordAttachmentCdnUrl(cdn)).toBe(true);
		});

		test("the media host qualifies too", () => {
			expect(isDiscordAttachmentCdnUrl(media)).toBe(true);
		});

		test("a missing hm param disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl(cdn.replace("&hm=def", ""))).toBe(false);
		});

		test("a missing ex param disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png?is=abc&hm=def")).toBe(false);
		});

		test("a missing is param disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png?ex=1&hm=def")).toBe(false);
		});

		test("QUIRK: empty param values still count as present", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png?ex=&is=&hm=")).toBe(true);
		});

		test("a non-attachment path on the cdn host disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/icons/1/x.png?ex=1&is=a&hm=b")).toBe(false);
		});

		test("QUIRK: the startsWith check is prefix-based, so /attachmentsX disqualifies but deeper paths qualify", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachmentsX?ex=1&is=a&hm=b")).toBe(false);
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/a/b/c/d.png?ex=1&is=a&hm=b")).toBe(true);
		});

		test("another host disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl("https://google.com/x")).toBe(false);
		});

		test("QUIRK: the host check is exact, so lookalikes disqualify", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com.evil.com/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(false);
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com:8443/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(false);
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com:443/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(true);
		});

		test("QUIRK: URL parsing lowercases the host, so uppercase hosts still qualify", () => {
			expect(isDiscordAttachmentCdnUrl("https://CDN.DISCORDAPP.COM/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(true);
		});

		test("QUIRK: URL parsing trims surrounding whitespace and control characters", () => {
			expect(isDiscordAttachmentCdnUrl(` ${cdn} `)).toBe(true);
		});

		test("an empty string is false", () => {
			expect(isDiscordAttachmentCdnUrl("")).toBe(false);
		});

		test("BUG FIXED: a malformed url is false instead of throwing Invalid URL", () => {
			expect(isDiscordAttachmentCdnUrl("not a url")).toBe(false);
		});

		test("QUIRK: non-string values coerce through URL — numbers and objects are false", () => {
			expect(isDiscordAttachmentCdnUrl(123 as any)).toBe(false);
			expect(isDiscordAttachmentCdnUrl({} as any)).toBe(false);
		});

		test("QUIRK: a URL instance coerces via toString and qualifies", () => {
			expect(isDiscordAttachmentCdnUrl(new URL(cdn) as any)).toBe(true);
		});

		test("QUIRK: param names are case-sensitive — EX disqualifies", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png?EX=1&is=a&hm=b")).toBe(false);
		});

		test("QUIRK: params qualify in any order and with extras", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png?hm=b&ex=1&is=a")).toBe(true);
			expect(isDiscordAttachmentCdnUrl(`${cdn}&width=10`)).toBe(true);
		});

		test("QUIRK: a fragment before the params turns them into no query at all", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png#ex=1&is=a&hm=b")).toBe(false);
		});

		test("QUIRK: userinfo is parsed away from the host, so authenticated urls still qualify", () => {
			expect(isDiscordAttachmentCdnUrl("https://user:pw@cdn.discordapp.com/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(true);
		});

		test("QUIRK: http and wss schemes parse like https", () => {
			expect(isDiscordAttachmentCdnUrl("http://cdn.discordapp.com/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(true);
			expect(isDiscordAttachmentCdnUrl("wss://cdn.discordapp.com/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(true);
		});

		test("QUIRK: a protocol-relative url has no host and is false", () => {
			expect(isDiscordAttachmentCdnUrl("//cdn.discordapp.com/attachments/1/2/x.png?ex=1&is=a&hm=b")).toBe(false);
		});

		test("QUIRK: a query-less attachment url is false — the trio defines this check", () => {
			expect(isDiscordAttachmentCdnUrl("https://cdn.discordapp.com/attachments/1/2/x.png")).toBe(false);
		});

		test("the whole matrix is stable across repeated calls", () => {
			expect([cdn, media, "", "not a url"].map(isDiscordAttachmentCdnUrl)).toEqual([true, true, false, false]);
		});
	});
});
