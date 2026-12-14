import { describe, expect, test } from "vitest";
import { parseDialogContent } from "../../build/dialog/parseDialogContent.js";

// project only the fields these pins care about, so undefined keys don't add noise
const parse = (content: string) => {
	const c = parseDialogContent(content);
	if (!c) return undefined;
	return { type:c.type, alias:c.alias, name:c.name, displayName:c.displayName, postType:c.postType, embedColor:c.embedColor, dialogImageUrl:c.dialogImageUrl, embedImageUrl:c.embedImageUrl, attachment:c.attachment, content:c.content };
};

describe("parseDialogContent", () => {

	describe("prefix", () => {

		test("returns undefined for nil content and a missing prefix", () => {
			expect(parseDialogContent("")).toBeUndefined();
			expect(parseDialogContent("no prefix")).toBeUndefined();
		});

		test("resolves a canonical type and the trailing content", () => {
			expect(parse("npc :: Hello")).toEqual({ type:"npc", alias:undefined, name:undefined, displayName:undefined, postType:undefined, embedColor:undefined, dialogImageUrl:undefined, embedImageUrl:undefined, attachment:undefined, content:"Hello" });
		});

		test("resolves an alias prefix", () => {
			expect(parse("Bob :: Hi there")).toEqual({ type:undefined, alias:"Bob", name:undefined, displayName:undefined, postType:undefined, embedColor:undefined, dialogImageUrl:undefined, embedImageUrl:undefined, attachment:undefined, content:"Hi there" });
		});

		test("DESIGN: a type immediately followed by (display) fails the prefix parse", () => {
			// "pc (Player)" cannot match the alias charset, so getTypeOrAlias rejects it — by design
			expect(parseDialogContent("pc (Player) :: Hi")).toBeUndefined();
		});

	});

	describe("name and displayName sections", () => {

		test("the first unaccounted section becomes the name", () => {
			const result = parse("npc :: Bob :: Hello")!;
			expect(result.name).toBe("Bob");
			expect(result.content).toBe("Hello");
		});

		test("DESIGN: a combined Name (Display) section splits, trimming the spaces at each entry's edges", () => {
			expect(parse("npc :: Bob (Bobby) :: Hello")).toMatchObject({ name:"Bob", displayName:"Bobby", content:"Hello" });
		});

		test("a leading (Display) section sets the displayName with no name", () => {
			expect(parse("npc :: (Player) :: Hi")).toMatchObject({ displayName:"Player", name:undefined, content:"Hi" });
		});

		test("a following (Display) section after a name sets the displayName and folds into it", () => {
			const result = parse("npc :: Bob :: (Bobby) :: Hi")!;
			expect(result.name).toBe("Bob (Bobby)");
			expect(result.displayName).toBe("Bobby");
			expect(result.content).toBe("Hi");
		});

		test("a second unaccounted section halts parsing and survives in content", () => {
			const result = parse("npc :: Bob :: Alice :: Hi")!;
			expect(result.name).toBe("Bob");
			expect(result.content).toBe("Alice :: Hi");
		});

	});

	describe("postType", () => {

		test("maps 'post' to the Post enum value", () => {
			expect(parse("npc :: post :: Hi")).toMatchObject({ postType:1, content:"Hi" });
		});

		test("maps 'embed' to the Embed enum value", () => {
			expect(parse("npc :: embed :: Hi")).toMatchObject({ postType:0, content:"Hi" });
		});

		test("postType matching is case-insensitive", () => {
			expect(parse("npc :: POST :: Hi")).toMatchObject({ postType:1, content:"Hi" });
			expect(parse("npc :: PoSt :: Hi")).toMatchObject({ postType:1, content:"Hi" });
			expect(parse("npc :: EMBED :: Hi")).toMatchObject({ postType:0, content:"Hi" });
		});

		test("a duplicate postType halts parsing", () => {
			const result = parse("npc :: post :: embed :: Hi")!;
			expect(result.postType).toBe(1); // first wins
			expect(result.content).toBe("embed :: Hi");
		});

	});

	describe("embedColor", () => {

		test("parses a 6-digit hex color", () => {
			expect(parse("npc :: #ff0000 :: Hi")).toMatchObject({ embedColor:"#ff0000", content:"Hi" });
		});

		test("expands a 3-digit hex color", () => {
			expect(parse("npc :: #abc :: Hi")).toMatchObject({ embedColor:"#aabbcc" });
		});

		test("accepts an 0x-prefixed 8-digit color", () => {
			expect(parse("npc :: 0x11223344 :: Hi")).toMatchObject({ embedColor:"#11223344" });
		});

		test("a duplicate color halts parsing", () => {
			const result = parse("npc :: #ff0000 :: #00ff00 :: Hi")!;
			expect(result.embedColor).toBe("#ff0000"); // first wins
			expect(result.content).toBe("#00ff00 :: Hi");
		});

	});

	describe("image urls", () => {

		test("a dialog url sets dialogImageUrl and unwraps angle brackets", () => {
			expect(parse("npc :: dialog = http://a.com/x.png :: Hi")).toMatchObject({ dialogImageUrl:"http://a.com/x.png", content:"Hi" });
		});

		test("an embed url sets embedImageUrl", () => {
			expect(parse("npc :: embed = http://a.com/y.png :: Hi")).toMatchObject({ embedImageUrl:"http://a.com/y.png", content:"Hi" });
		});

		test("DESIGN: a bare url is stored as embedImageUrl", () => {
			expect(parse("npc :: http://bare.com :: Hi")).toMatchObject({ embedImageUrl:"http://bare.com", content:"Hi" });
		});

		test("a wrapped bare url is unwrapped", () => {
			expect(parse("npc :: <http://a.com> :: Hi")).toMatchObject({ embedImageUrl:"http://a.com" });
		});

		test("a duplicate dialog image halts parsing", () => {
			const result = parse("npc :: dialog = http://a.com/x.png :: dialog = http://b.com/y.png :: Hi")!;
			expect(result.dialogImageUrl).toBe("http://a.com/x.png"); // first wins
			expect(result.content).toContain("dialog = http://b.com/y.png");
		});

	});

	describe("attachment", () => {

		test("an 'attachment' section sets the flag", () => {
			expect(parse("npc :: attachment :: Hi")).toMatchObject({ attachment:true, content:"Hi" });
		});

		test("a duplicate 'attachment' becomes the name", () => {
			// second occurrence: attachment already true, so it falls through to the name branch
			expect(parse("npc :: attachment :: attachment :: Hi")).toMatchObject({ attachment:true, name:"attachment", content:"Hi" });
		});

	});

	describe("combined sections", () => {

		test("parses multiple sections in order, with the first unaccounted section becoming the name", () => {
			expect(parse("pc :: (Player) :: post :: #00ff00 :: Bob :: Hi")).toEqual({
				type:"pc", alias:undefined, name:"Bob", displayName:"Player", postType:1, embedColor:"#00ff00", dialogImageUrl:undefined, embedImageUrl:undefined, attachment:undefined, content:"Hi",
			});
		});

		test("content is trimmed of the leading :: and surrounding whitespace", () => {
			expect(parse("npc ::   spaced content   ")!.content).toBe("spaced content");
		});

		test("a prefix with no sections yields empty content", () => {
			expect(parse("npc ::")!.content).toBe("");
		});

	});

});
