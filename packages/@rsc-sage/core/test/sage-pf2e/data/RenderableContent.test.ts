import { describe, expect, test } from "vitest";
import { RenderableContent } from "../../../build/sage-pf2e/data/RenderableContent.js";

type ItemArg = ConstructorParameters<typeof RenderableContent>[0];
// the constructor reads item.source{name,toAonLink,toLink}, item.pages, item.toAonLink/toLink
const stubItem = (pages?: string[]) => ({
	source: { name: "Core Rulebook", toAonLink: () => "aon-src", toLink: () => "link-src" },
	pages,
	toAonLink: () => "aon-item",
	toLink: () => "link-item",
}) as unknown as ItemArg;

const sectionContent = (rc: RenderableContent, titlePart: string) => rc.sections.find(s => s.title?.includes(titlePart))?.content;

describe("RenderableContent (pf2e)", () => {

	describe("toParagraphs", () => {

		test("the label is bolded on the first line and tabs follow", () => {
			expect(RenderableContent.toParagraphs(["a", "b"], "Label")).toEqual(["<b>Label</b> a", "\tb"]);
		});

		test("without a label the first line is plain and the rest are tabbed", () => {
			expect(RenderableContent.toParagraphs(["a", "b"])).toEqual(["a", "\tb"]);
		});

		test("QUIRK: a NEWLINE label is not bolded — it passes through raw", () => {
			expect(RenderableContent.toParagraphs(["a"], "\n")).toEqual(["\na"]);
		});

		test("nil input yields an empty list", () => {
			expect(RenderableContent.toParagraphs(undefined as unknown as string[])).toEqual([]);
		});

	});

	describe("constructor", () => {

		test("an item with a source builds Source, AoN, and Links sections", () => {
			const rc = new RenderableContent(stubItem(["283"]));
			expect(rc.sections.map(s => s.title)).toEqual([
				"<b>Source:</b> Core Rulebook pg 283",
				"<b>Archives of Nethys</b>",
				"<b>Links</b>",
			]);
			expect(sectionContent(rc, "Source")).toEqual(["aon-src", "link-src"]);
			expect(sectionContent(rc, "Nethys")).toEqual(["aon-item"]);
			expect(sectionContent(rc, "Links")).toEqual(["link-item"]);
		});

		test("QUIRK: addLink=false skips the AoN/Links sections but KEEPS the source link (it is set outside the guard)", () => {
			const rc = new RenderableContent(stubItem(), false);
			expect(rc.sections.find(s => s.title?.includes("Nethys"))).toBeUndefined();
			expect(sectionContent(rc, "Source")).toEqual(["aon-src", "link-src"]);
		});

		test("an item without pages omits the pg suffix", () => {
			const rc = new RenderableContent(stubItem());
			expect(rc.sections[0].title).toBe("<b>Source:</b> Core Rulebook");
		});

		test("no item yields no sections", () => {
			expect(new RenderableContent().sections).toHaveLength(0);
		});

		test("the sections getter is idempotent — repeated calls do not double-push", () => {
			const rc = new RenderableContent(stubItem());
			const first = rc.sections.length;
			expect(rc.sections.length).toBe(first);
		});

	});

	describe("append helpers", () => {

		test("appendParagraphs bolds the label on the first line and tabs the rest", () => {
			const rc = new RenderableContent();
			rc.appendParagraphs(["x", "y"], "P");
			expect(rc.sections.flatMap(s => s.content)).toEqual(["<b>P</b> x", "\ty"]);
		});

		test("appendParagraphs with empty input appends nothing", () => {
			const rc = new RenderableContent();
			rc.appendParagraphs([]);
			expect(rc.sections).toHaveLength(0);
		});

		test("appendBlockquote wraps the joined paragraphs", () => {
			const rc = new RenderableContent();
			rc.appendBlockquote(["q1", "q2"]);
			expect(rc.sections.flatMap(s => s.content)).toEqual(["<blockquote>q1\n\tq2</blockquote>"]);
		});

		test("the link adders filter out blank and nil entries", () => {
			const rc = new RenderableContent();
			rc.addAonLink("  ", "real", null as unknown as string);
			expect(sectionContent(rc, "Nethys")).toEqual(["real"]);
		});

		test("setSource formats the title with joined pages and pushes an optional link", () => {
			const rc = new RenderableContent();
			rc.setSource("Book", ["1", "2"], "lnk");
			const section = rc.sections.find(s => s.title?.includes("Book"));
			expect(section?.title).toBe("<b>Source:</b> Book pg 1, 2");
			expect(section?.content).toEqual(["lnk"]);
		});

		test("setSource without pages omits the pg suffix", () => {
			const rc = new RenderableContent();
			rc.setSource("Book");
			expect(rc.sections.find(s => s.title?.includes("Book"))?.title).toBe("<b>Source:</b> Book");
		});

	});

});