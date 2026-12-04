import { describe, expect, test } from "vitest";
import { correctEscapedMentions } from "../../build/index.js";

const user = "<@1234567890123456>";
const role = "<@&1234567890123456>";

describe("formatting", () => {
	describe("correctEscapedMentions", () => {
		test("QUIRK: with no enabled options the value is returned untouched", () => {
			const value = `\`${user}\``;
			expect(correctEscapedMentions(value, { })).toBe(value);
		});

		test("an escaped user mention is unescaped when users is enabled", () => {
			expect(correctEscapedMentions(`\`${user}\``, { users:true })).toBe(user);
		});

		test("an escaped role mention is unescaped when roles is enabled", () => {
			expect(correctEscapedMentions(`\`${role}\``, { roles:true })).toBe(role);
		});

		test("an escaped unicode emoji is unescaped when emoji is enabled", () => {
			expect(correctEscapedMentions("`💣`", { emoji:true })).toBe("💣");
		});

		test("an escaped custom discord emoji is unescaped", () => {
			expect(correctEscapedMentions("`<:die:1234567890123456>`", { emoji:true })).toBe("<:die:1234567890123456>");
		});

		test("an escaped animated discord emoji is unescaped", () => {
			expect(correctEscapedMentions("`<a:die:1234567890123456>`", { emoji:true })).toBe("<a:die:1234567890123456>");
		});

		test("QUIRK: a :shortcode: is not an emoji to EmojiRegExp, so it stays escaped", () => {
			expect(correctEscapedMentions("`:die:`", { emoji:true })).toBe("`:die:`");
		});

		test("QUIRK: mentions with fewer than 16 digits stay escaped", () => {
			expect(correctEscapedMentions("`<@123>`", { users:true })).toBe("`<@123>`");
			expect(correctEscapedMentions("`<:die:1234567890123>`", { emoji:true })).toBe("`<:die:1234567890123>`");
		});

		test("QUIRK: option gating — a user mention ignores emoji and a unicode emoji ignores roles", () => {
			expect(correctEscapedMentions(`\`${user}\``, { emoji:true })).toBe(`\`${user}\``);
			expect(correctEscapedMentions("`💣`", { roles:true })).toBe("`💣`");
		});

		test("QUIRK: text between two mentions is re-escaped", () => {
			expect(correctEscapedMentions("`💣 and 💥`", { emoji:true })).toBe("💣` and `💥");
		});

		test("QUIRK: within one span, only the enabled kinds are unescaped", () => {
			expect(correctEscapedMentions(`\`${user} and ${role}\``, { users:true, roles:true })).toBe(`${user}\` and \`${role}`);
			expect(correctEscapedMentions(`\`${user} and ${role}\``, { users:true })).toBe(`${user}\` and ${role}\``);
		});

		test("QUIRK: a span of only whitespace collapses to the bare whitespace", () => {
			expect(correctEscapedMentions("` `", { users:true })).toBe(" ");
		});

		test("QUIRK: whitespace around a non-mention is not blank, so the span survives", () => {
			expect(correctEscapedMentions("` :die: `", { emoji:true })).toBe("` :die: `");
		});

		test("QUIRK: doubled outer ticks block the span match entirely", () => {
			expect(correctEscapedMentions("`` :die: ``", { emoji:true })).toBe("`` :die: ``");
		});

		test("QUIRK: a trailing orphan tick is left alone", () => {
			expect(correctEscapedMentions("`a`b`", { users:true })).toBe("`a`b`");
		});

		test("QUIRK: an empty-ish span of colons is not a mention", () => {
			expect(correctEscapedMentions("`::`", { emoji:true })).toBe("`::`");
		});

		test("text without escaped spans passes through untouched", () => {
			expect(correctEscapedMentions(`no escapes ${user} here`, { users:true })).toBe(`no escapes ${user} here`);
		});

		test("multiple spans are each corrected independently", () => {
			const value = `a \`${user}\` b \`x\` c`;
			expect(correctEscapedMentions(value, { users:true })).toBe(`a ${user} b \`x\` c`);
		});

		test("QUIRK: already-unescaped mentions are not re-escaped", () => {
			expect(correctEscapedMentions(user, { users:true })).toBe(user);
		});

		test("QUIRK: the global regexp scans all spans in one pass", () => {
			const value = `\`${user}\` mid \`${role}\``;
			expect(correctEscapedMentions(value, { users:true, roles:true })).toBe(`${user} mid ${role}`);
		});

		test("QUIRK: whitespace-only tokens between mentions have their escaping ticks scrubbed", () => {
			expect(correctEscapedMentions(`\`${user}   ${role}\``, { users:true, roles:true })).toBe(`${user}   ${role}`);
		});
	});
});
