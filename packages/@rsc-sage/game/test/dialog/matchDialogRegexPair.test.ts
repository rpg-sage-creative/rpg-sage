import { describe, expect, test } from "vitest";
import { matchDialogRegexPair } from "../../build/dialog/matchDialogRegexPair.js";

describe("dialog", () => {

	describe("matchDialogRegexPair urls", () => {

		test(`matches a bare dialog image url`, () => {
			const value = `:: dialog = https://cdn.discordapp.com/attachments/1/2/image.png ::`;
			const match = matchDialogRegexPair(value);
			expect(match).toMatchObject({ key:"dialogImageUrl", dialogUrl:`https://cdn.discordapp.com/attachments/1/2/image.png` });
		});

		test(`matches a wrapped dialog image url`, () => {
			const value = `:: dialog = <https://cdn.discordapp.com/attachments/1/2/image.png> ::`;
			const match = matchDialogRegexPair(value);
			expect(match).toMatchObject({ key:"dialogImageUrl", dialogUrl:`<https://cdn.discordapp.com/attachments/1/2/image.png>` });
		});

		test(`matches a bare embed image url`, () => {
			const value = `:: embed = http://a.com/x?y=1&z=2#frag ::`;
			const match = matchDialogRegexPair(value);
			expect(match).toMatchObject({ key:"embedImageUrl", embedUrl:`http://a.com/x?y=1&z=2#frag` });
		});

		test(`matches a bare url`, () => {
			const value = `:: https://a.com/path?q=b ::`;
			const match = matchDialogRegexPair(value);
			expect(match).toMatchObject({ key:"url", url:`https://a.com/path?q=b` });
		});

		test(`matches a wrapped url`, () => {
			const value = `:: <http://a.com> ::`;
			const match = matchDialogRegexPair(value);
			expect(match).toMatchObject({ key:"url", url:`<http://a.com>` });
		});

		test(`does not match an invalid url`, () => {
			const value = `:: ftps://a.com ::`;
			const match = matchDialogRegexPair(value);
			// falls through to the "other" pair rather than matching as a url
			expect(match?.key).toBe("other");
		});

	});

	describe("matchDialogRegexPair non-urls", () => {

		test(`matches post type`, () => {
			const match = matchDialogRegexPair(`:: post ::`);
			expect(match).toMatchObject({ key:"postType", postType:"post" });
		});

		test(`matches a combined name and display name`, () => {
			const match = matchDialogRegexPair(`:: Bob (Bobby) ::`);
			expect(match).toMatchObject({ key:"nameAndDisplayName", dialogName:"Bob", displayName:"Bobby" });
		});

		test(`matches a bare display name`, () => {
			const match = matchDialogRegexPair(`:: (Player) ::`);
			expect(match).toMatchObject({ key:"displayName", displayName:"Player" });
		});

		test(`matches an embed color`, () => {
			const match = matchDialogRegexPair(`:: #ff0000 ::`);
			expect(match).toMatchObject({ key:"embedColor", color:"#ff0000" });
		});

		test(`falls through to other for plain content`, () => {
			const match = matchDialogRegexPair(`:: some other content ::`);
			expect(match).toMatchObject({ key:"other", other:"some other content" });
		});

	});

});