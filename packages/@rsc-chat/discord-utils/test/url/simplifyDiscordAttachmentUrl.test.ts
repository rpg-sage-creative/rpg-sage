import { describe, expect, test } from "vitest";
import { simplifyDiscordAttachmentUrl } from "../../build/index.js";

const web = "https://media.discordapp.net/attachments/1140421024777781340/1141450682545745930/opal.png";
const app = "https://cdn.discordapp.com/attachments/1140421024777781340/1141450682545745930/opal.png";

describe("url", () => {
	describe("simplifyDiscordAttachmentUrl", () => {
		test("a web url with a query becomes the app url without the query", () => {
			expect(simplifyDiscordAttachmentUrl(`${web}?width=211&height=211`)).toBe(app);
		});

		test("a web url without a query becomes the app url", () => {
			expect(simplifyDiscordAttachmentUrl(web)).toBe(app);
		});

		test("QUIRK: an app url keeps its query — only the web prefix is simplified", () => {
			expect(simplifyDiscordAttachmentUrl(`${app}?width=211`)).toBe(`${app}?width=211`);
		});

		test("QUIRK: an empty string passes through as an empty string, not undefined", () => {
			expect(simplifyDiscordAttachmentUrl("")).toBe("");
		});

		test("QUIRK: undefined and null pass through untouched", () => {
			expect(simplifyDiscordAttachmentUrl(undefined)).toBeUndefined();
			expect(simplifyDiscordAttachmentUrl(null as never)).toBeNull();
		});

		test("QUIRK: the prefix match is startsWith, so a longer host still rewrites", () => {
			expect(simplifyDiscordAttachmentUrl("https://media.discordapp.netT/x.png")).toBe("https://cdn.discordapp.comT/x.png");
		});

		test("QUIRK: a query-less url with a fragment keeps the whole fragment", () => {
			expect(simplifyDiscordAttachmentUrl(`${web}#frag`)).toBe(`${app}#frag`);
		});

		test("QUIRK: a fragment containing ? truncates from the first ?, keeping any earlier fragment text", () => {
			expect(simplifyDiscordAttachmentUrl(`${web}#a?b`)).toBe(`${app}#a`);
		});

		test("QUIRK: a bare ? right after the prefix truncates to just the app prefix", () => {
			expect(simplifyDiscordAttachmentUrl("https://media.discordapp.net?")).toBe("https://cdn.discordapp.com");
		});

		test("QUIRK: the host match is case-sensitive, so an uppercase host passes through", () => {
			const url = `${web.replace("media.discordapp.net", "MEDIA.DISCORDAPP.NET")}?width=1`;
			expect(simplifyDiscordAttachmentUrl(url)).toBe(url);
		});

		test("an http web url passes through because only the https prefix matches", () => {
			const url = "http://media.discordapp.net/attachments/1/2/x.png?width=1";
			expect(simplifyDiscordAttachmentUrl(url)).toBe(url);
		});

		test("simplifying is idempotent", () => {
			const once = simplifyDiscordAttachmentUrl(`${web}?width=211`);
			expect(simplifyDiscordAttachmentUrl(once)).toBe(once);
		});

		test("web and app urls of the same attachment compare equal after simplifying", () => {
			const fromWeb = simplifyDiscordAttachmentUrl(`${web}?width=211&height=211`);
			const fromApp = simplifyDiscordAttachmentUrl(app);
			expect(fromWeb).toBe(fromApp);
		});
	});
});
