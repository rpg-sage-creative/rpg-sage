import { describe, expect, test } from "vitest";
import { CharacterBase } from "../../build/character/CharacterBase.js";

class TestCharacter extends CharacterBase<any> {
	public get gameSystem() { return "pf2e" as any; }
	public get importedFrom() { return "JSON" as const; }
	public getValidSections(): string[] { return []; }
	public getValidViews(): string[] { return []; }
	public toHtmlName() { return this.name; }
	public toHtml() { return ""; }
	public async save() { return true; }
}

const char = (core: any = {}) => new TestCharacter(core);

describe("CharacterBase", () => {

	describe("identity", () => {

		test("generates a snowflake id when the core has none", () => {
			const c = char();
			expect(typeof c.id).toBe("string");
			expect(c.id.length).toBeGreaterThan(5);
		});

		test("keeps a provided id", () => {
			expect(char({ id:"fixed" }).id).toBe("fixed");
		});

		test("DESIGN: migrates a deprecated userDid onto userId and deletes it", () => {
			const core:any = { userDid:"u1" };
			const c = char(core);
			expect(c.userId).toBe("u1");
			expect("userDid" in core).toBe(false);
		});

	});

	describe("name and userId", () => {

		test("name defaults to empty string and round-trips through the setter", () => {
			const c = char();
			expect(c.name).toBe("");
			c.name = "Bob";
			expect(c.name).toBe("Bob");
		});

		test("userId defaults to empty string", () => {
			expect(char().userId).toBe("");
		});

		test("DESIGN: setting userId to nil stores undefined, getter still yields empty string", () => {
			const c = char();
			c.userId = undefined;
			expect((c as any).core.userId).toBeUndefined();
			expect(c.userId).toBe("");
		});

		test("characterId defaults to empty string and stores nil as undefined", () => {
			const c = char();
			expect(c.characterId).toBe("");
			c.characterId = null;
			expect((c as any).core.characterId).toBeUndefined();
		});

	});

	describe("sheetRef", () => {

		test("returns the stored sheetRef when present", () => {
			const ref = { channelId:"c", guildId:"g", messageId:"m" };
			expect(char({ sheetRef:ref }).sheetRef).toBe(ref);
		});

		test("synthesizes a sheetRef from legacy messageId", () => {
			expect(char({ messageId:"m1" }).sheetRef).toEqual({ messageId:"m1" });
		});

		test("returns undefined when neither sheetRef nor messageId exists", () => {
			expect(char().sheetRef).toBeUndefined();
		});

		test("hasSheetRef is true for a stored ref or legacy messageId", () => {
			expect(char({ sheetRef:{ channelId:"c", guildId:"g", messageId:"m" } }).hasSheetRef).toBe(true);
			expect(char({ messageId:"m1" }).hasSheetRef).toBe(true);
		});

		test("hasSheetRef is false when neither exists", () => {
			expect(char().hasSheetRef).toBe(false);
		});

		test("setSheetRef reports changed on first assignment", () => {
			const c = char();
			expect(c.setSheetRef({ channelId:"c", guildId:"g", messageId:"m" })).toBe(true);
		});

		test("setSheetRef reports unchanged when every field matches", () => {
			const c = char();
			c.setSheetRef({ channelId:"c", guildId:"g", messageId:"m" });
			expect(c.setSheetRef({ channelId:"c", guildId:"g", messageId:"m" })).toBe(false);
		});

		test("setSheetRef reports changed when any field differs", () => {
			const c = char();
			c.setSheetRef({ channelId:"c", guildId:"g", messageId:"m" });
			expect(c.setSheetRef({ channelId:"c", guildId:"g", messageId:"other" })).toBe(true);
		});

		test("setSheetRef deletes the legacy messageId", () => {
			const core:any = { messageId:"m" };
			char(core).setSheetRef({ channelId:"c", guildId:"g", messageId:"m2" });
			expect(core.messageId).toBeUndefined();
		});

		test("setSheetRef(null) clears the ref and reports changed only if one existed", () => {
			const withRef = char({ sheetRef:{ channelId:"c", guildId:"g", messageId:"m" } });
			expect(withRef.setSheetRef(null)).toBe(true);
			expect(withRef.hasSheetRef).toBe(false);
			expect(char().setSheetRef(null)).toBe(false);
		});

		test("setSheetRef(null) reports changed when only a legacy messageId exists", () => {
			const core:any = { messageId:"m" };
			const c = char(core);
			expect(c.setSheetRef(null)).toBe(true);
			expect(core.messageId).toBeUndefined();
			expect(c.hasSheetRef).toBe(false);
		});

	});

	describe("sheet values", () => {

		test("set and get a sheet value", () => {
			const c = char();
			c.setSheetValue("k", "v");
			expect(c.getSheetValue("k")).toBe("v");
		});

		test("setting a value to undefined deletes the key", () => {
			const core:any = {};
			const c = char(core);
			c.setSheetValue("k", "v");
			c.setSheetValue("k", undefined);
			expect(core.sheet).toEqual({});
			expect(c.getSheetValue("k")).toBeUndefined();
		});

		test("setting a value to null deletes the key", () => {
			const core:any = {};
			const c = char(core);
			c.setSheetValue("k", "v");
			c.setSheetValue("k", null);
			expect(core.sheet).toEqual({});
			expect(c.getSheetValue("k")).toBeUndefined();
		});

		test("the sheet is lazily created on first access", () => {
			const core:any = {};
			char(core).setSheetValue("k", "v");
			expect(core.sheet).toEqual({ k:"v" });
		});

		test("getSheetValue preserves non-string values", () => {
			const c = char({ sheet:{ n:42 } });
			expect(c.getSheetValue<number>("n")).toBe(42);
		});

		test("getSheetValue coerces a legacy stored null to undefined", () => {
			const c = char({ sheet:{ k:null } });
			expect(c.getSheetValue("k")).toBeUndefined();
		});

		test("removeSheetValue deletes the key", () => {
			const core:any = {};
			const c = char(core);
			c.setSheetValue("k", "v");
			c.removeSheetValue("k");
			expect(core.sheet).toEqual({});
			expect(c.getSheetValue("k")).toBeUndefined();
		});

		test("removeSheetValue is a no-op for a missing key", () => {
			const c = char();
			c.removeSheetValue("missing");
			expect(c.getSheetValue("missing")).toBeUndefined();
		});

	});

	describe("active sections", () => {

		test("DESIGN: base getCharacterSections is undefined, so an empty character yields []", () => {
			expect(char().getActiveSections()).toEqual([]);
		});

		test("falls back to the sheet's activeSections value", () => {
			expect(char({ sheet:{ activeSections:["A","B"] } }).getActiveSections()).toEqual([ "A", "B" ]);
		});

	});

	describe("sheet macros", () => {

		const user = { id:"u1", macros:[
			{ category:"Bob", dice:"1d4" },
			{ category:"Other", dice:"1d6" },
			{ category:"Bob", dice:null },
		] as any };

		test("DESIGN: user macros are filtered by name-matching category and a truthy dice", () => {
			const macros = char({ name:"Bob" }).getSheetMacros("user", user);
			expect(macros).toHaveLength(1);
		});

		test("matched macros are re-keyed with a usr index and Macro Roll prefix", () => {
			const [ macro ] = char({ name:"Bob" }).getSheetMacros("user", user) as any[];
			expect(macro.id).toBe("usr-0");
			expect(macro.prefix).toBe("Macro Roll");
			expect(macro.category).toBe("Bob");
		});

		test("attack and spell types return an empty list on the base class", () => {
			expect(char({ name:"Bob" }).getSheetMacros("attack")).toEqual([]);
			expect(char({ name:"Bob" }).getSheetMacros("spell")).toEqual([]);
		});

		test("a nil macro user yields an empty list", () => {
			expect(char({ name:"Bob" }).getSheetMacros("user", undefined)).toEqual([]);
		});

		test("setSheetMacroUser records the user id only when macros match", () => {
			const matched = char({ name:"Bob" });
			matched.setSheetMacroUser(user as any);
			expect(matched.getSheetValue("macroUserId")).toBe("u1");

			const unmatched = char({ name:"Zed" });
			unmatched.setSheetMacroUser(user as any);
			expect(unmatched.getSheetValue("macroUserId")).toBeUndefined();
		});

		test("a macro carrying both dialog and dice is excluded so the DiceMacroBase cast stays sound", () => {
			const both = { id:"u1", macros:[
				{ category:"Bob", dice:"1d4", dialog:"a dialog" },
				{ category:"Bob", dice:"1d6" },
			] as any };
			expect(char({ name:"Bob" }).getSheetMacros("user", both)).toHaveLength(1);
		});

		test("generated usr id and Macro Roll prefix win over keys smuggled into the macro", () => {
			const smuggle = { id:"u1", macros:[
				{ category:"Bob", dice:"1d4", id:"INJECTED", prefix:"HACKED" } as any,
			] };
			const [ macro ] = char({ name:"Bob" }).getSheetMacros("user", smuggle) as any[];
			expect(macro.id).toBe("usr-0");
			expect(macro.prefix).toBe("Macro Roll");
		});

	});

	describe("abstract surface", () => {

		test("the concrete subclass satisfies the abstract contract", async () => {
			const c = char({ name:"Bob" });
			expect(c.gameSystem).toBe("pf2e");
			expect(c.importedFrom).toBe("JSON");
			expect(c.toHtmlName()).toBe("Bob");
			expect(await c.save()).toBe(true);
		});

		test("toActiveHtml delegates to toHtml with the active sections", () => {
			expect(char().toActiveHtml()).toBe("");
		});

	});

});
