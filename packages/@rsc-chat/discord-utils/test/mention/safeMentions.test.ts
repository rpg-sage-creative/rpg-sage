import { describe, expect, test } from "vitest";
import { safeMentions } from "../../build/index.js";

const ZWSP = "​";

describe("mention", () => {
	describe("safeMentions", () => {
		test("@here is neutralized with a zero-width space", () => {
			expect(safeMentions("one @here")).toBe(`one @${ZWSP}here`);
		});

		test("@everyone is neutralized with a zero-width space", () => {
			expect(safeMentions("two @everyone")).toBe(`two @${ZWSP}everyone`);
		});

		test("multiple tags in one message are all neutralized", () => {
			expect(safeMentions("@here and @everyone")).toBe(`@${ZWSP}here and @${ZWSP}everyone`);
		});

		test("matching is case-insensitive", () => {
			expect(safeMentions("@HERE @Everyone")).toBe(`@${ZWSP}HERE @${ZWSP}Everyone`);
		});

		test("the original tag casing is preserved after the zero-width space", () => {
			expect(safeMentions("@Everyone")).toBe(`@${ZWSP}Everyone`);
		});

		test("QUIRK: there is no word-boundary guard, so @hereish gets mangled too", () => {
			expect(safeMentions("@hereish")).toBe(`@${ZWSP}hereish`);
		});

		test("QUIRK: an empty string passes through the falsy guard untouched", () => {
			expect(safeMentions("")).toBe("");
		});

		test("user mentions are left alone", () => {
			expect(safeMentions("<@1234567890123456> @here")).toBe(`<@1234567890123456> @${ZWSP}here`);
		});

		test("content without tags is returned unchanged", () => {
			expect(safeMentions("no pings here")).toBe("no pings here");
		});

		test("QUIRK: an already-safe mention is idempotent — the zero-width space blocks re-matching", () => {
			expect(safeMentions(`@${ZWSP}here`)).toBe(`@${ZWSP}here`);
		});

		test("QUIRK: only the @tag form is matched — a bare \"here\" is untouched", () => {
			expect(safeMentions("here everyone")).toBe("here everyone");
		});
	});
});
