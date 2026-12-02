import { describe, expect, test } from "vitest";
import { createHtmlTagRegex } from "../../build/index.js";

describe("html", () => {
	describe("createHtmlTagRegex", () => {

		test(`matches a close tag: "</div>"`, () => {
			expect("</div>".match(createHtmlTagRegex())?.[0]).toBe("</div>");
		});

		test(`matches self-closing elements with an optional slash: "<br/>" and "<img src='a'>"`, () => {
			const re = createHtmlTagRegex();
			expect("<br/>".match(re)?.[0]).toBe("<br/>");
			expect("<img src='a'>".match(re)?.[0]).toBe("<img src='a'>");
		});

		test(`does NOT match open tags as full elements: "<b>x</b>" only yields the "</b>" close tag`, () => {
			expect("<b>x</b>".match(createHtmlTagRegex())?.[0]).toBe("</b>");
		});

		test(`only br/hr/img/input/link/meta may self-close; "<div/>" and "<div>" do not match`, () => {
			const re = createHtmlTagRegex();
			expect("<div/>".match(re)).toBeNull();
			expect("<div>".match(re)).toBeNull();
		});

		test(`default flags are "" and the tagName group is captured`, () => {
			const re = createHtmlTagRegex();
			expect(re.flags).toBe("");
			expect("</div>".match(re)?.groups?.tagName).toBe("div");
		});

		test(`flags option passes through: createHtmlTagRegex({ flags:"g" }).flags === "g"`, () => {
			expect(createHtmlTagRegex({ flags:"g" }).flags).toBe("g");
		});

	});
});
