import { describe, expect, test } from "vitest";
import { getSimpleHtmlElementRegex } from "../../build/index.js";

describe("html", () => {
	describe("getSimpleHtmlElementRegex", () => {

		test(`default regex matches comments into the comment group`, () => {
			expect("x<!--c-->y".match(getSimpleHtmlElementRegex())?.groups?.comment).toBe("<!--c-->");
		});

		test(`self-closing elements land in selfCloseName with attributes kept out of the name`, () => {
			const groups = "<br class='x'>".match(getSimpleHtmlElementRegex())?.groups;
			expect(groups?.selfCloseName).toBe("br");
			expect(groups?.selfCloseAttributes).toContain("class=");
		});

		test(`full elements expose fullTagName and inner`, () => {
			const groups = "<b>hi</b>".match(getSimpleHtmlElementRegex())?.groups;
			expect(groups?.fullTagName).toBe("b");
			expect(groups?.inner).toBe("hi");
		});

		test(`default is case-insensitive (iFlag defaults to "i")`, () => {
			const re = getSimpleHtmlElementRegex();
			expect(re.flags).toBe("i");
			expect("<B>hi</B>".match(re)?.groups?.inner).toBe("hi");
		});

		test(`element filter restricts matches: element:"br" ignores <div></div> but still matches "<BR>"`, () => {
			const re = getSimpleHtmlElementRegex({ element:"br", gFlag:"g" });
			expect(re.flags).toBe("gi");
			expect("<BR>".match(re)?.[0]).toBe("<BR>");
			expect("<div></div>".match(re)).toBeNull();
		});

		test(`mixed filter splits into self-close and full-tag alternatives: element:"img|div" matches both`, () => {
			const re = getSimpleHtmlElementRegex({ element:"img|div", gFlag:"g" });
			expect([..."<img><div>x</div>".matchAll(re)].map(m => m[0])).toStrictEqual(["<img>", "<div>x</div>"]);
		});

		test(`iFlag:"" disables case-insensitivity: flags become "g" only`, () => {
			expect(getSimpleHtmlElementRegex({ gFlag:"g", iFlag:"" }).flags).toBe("g");
		});

	});
});
