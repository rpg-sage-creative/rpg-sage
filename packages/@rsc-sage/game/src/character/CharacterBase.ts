import type { GameSystemCode } from "@rsc-sage/data";
import { HasIdCore, type IdCore } from "@rsc-utils/class-utils";
import { generateSnowflake } from "@rsc-utils/id-utils";
import { StringMatcher } from "@rsc-utils/string-utils";
import { isNullOrUndefined, type Optional } from "@rsc-utils/type-utils";
import type { DiceMacroBase, MacroBase } from "../dice/index.js";

type MessageReference = { channelId:string; guildId:string|undefined; messageId:string|undefined; };

type TSimpleMap = { [key:string]:any; };

export interface CharacterBaseCore<T extends string = string> extends IdCore<T> {

	/** the id of the Sage character used for dialog */
	characterId?: string;

	/** name of the character */
	name?: string;

	/** @deprecated sheetRef will be used going forward */
	messageId?: string;

	/** a map of state data used by the char sheet linked in .sheetRef */
	sheet?: TSimpleMap;

	/** message where the char sheet is posted */
	sheetRef?: MessageReference;

	/** link to the character's user */
	userId?: string;
}


type OldCore = CharacterBaseCore & {
	/** @deprecated use userId */
	userDid?: string;
}
function updateCore<T extends CharacterBaseCore>(core: OldCore): T {
	if (core.userDid) {
		core.userId = core.userDid;
		delete core.userDid;
	}
	return core as T;
}

interface HasSheet<SectionType extends string = string, ViewType extends string = string> {
	getActiveSections(): SectionType[];

	/** Returns a list of sections that have data to render. */
	getValidSections(): SectionType[];

	/** Returns a list of views that have sections with data to render. */
	getValidViews(): ViewType[];
}

export abstract class CharacterBase<
			Core extends CharacterBaseCore<ObjectType> = CharacterBaseCore<any>,
			SectionType extends string = string,
			ViewType extends string = string,
			ObjectType extends string = string
		> extends HasIdCore<Core, ObjectType> implements HasSheet<SectionType, ViewType> {
	public constructor(core: Core) {
		super(updateCore(core));
		if (!core.id) {
			core.id = generateSnowflake();
		}
	}

	public get name(): string { return this.core.name ?? ""; }
	public set name(name: string) { this.core.name = name; }

	/** The characterId value from the Game or User. */
	public get characterId(): string { return this.core.characterId ?? ""; }
	public set characterId(characterId: Optional<string>) { this.core.characterId = characterId ?? undefined; }

	/** The messageId value from the Message where the character sheet is posted. */
	public get sheetRef(): MessageReference | undefined {
		if (this.core.sheetRef) return this.core.sheetRef;
		// this allows us to function from old/inadequate data
		if (this.core.messageId) return { messageId:this.core.messageId } as MessageReference;
		return undefined;
	}

	/**
	 * Updates the sheetRef data if different.
	 * Deletes legacy messageId.
	 * Returns true if the new value is different from the original value.
	 */
	public setSheetRef(msgRef: Optional<MessageReference>): boolean {
		let changed = false;
		if (msgRef) {
			const { channelId, guildId, messageId } = msgRef;

			// see if we have any changes
			const { sheetRef } = this.core;
			changed = !sheetRef
				|| sheetRef.guildId !== guildId
				|| sheetRef.channelId !== channelId
				|| sheetRef.messageId !== messageId;

			this.core.sheetRef = { channelId, guildId, messageId };

		}else {
			changed = !!this.core.sheetRef || !!this.core.messageId;
			this.core.sheetRef = undefined;
		}
		if (this.core.messageId) delete this.core.messageId;
		return changed;
	}

	/** Returns true if sheetRef is defined (or legacy messageId is defined). */
	public get hasSheetRef(): boolean { return this.core.sheetRef !== undefined || this.core.messageId !== undefined; }

	/** The id value from the characterId's User. */
	public get userId(): string { return this.core.userId ?? ""; }
	public set userId(userId: Optional<string>) { this.core.userId = userId ?? undefined; }

	//#region interactive char sheet
	/** Lazily creates the sheet object. */
	private get sheet(): Record<string, any> { return this.core.sheet ??= {}; }
	/**
	 * Coerces old null values to undefined.
	 * @TODO Decide if empty/blank strings should be allowed.
	 */
	public getSheetValue<V = string>(key: string): V | undefined {
		return this.sheet[key] ?? undefined;
	}
	/**
	 * Sets the key/value pair on the sheet.
	 * Passing null or undefined instead calls {@link removeSheetValue}.
	 * @TODO Decide if empty/blank strings should be allowed.
	 */
	public setSheetValue<V>(key: string, value: Optional<V>): void {
		if (isNullOrUndefined(value)) {
			this.removeSheetValue(key);
		}else {
			this.sheet[key] = value;
		}
	}
	/** Explicitly removes the key from the sheet. */
	public removeSheetValue(key: string): void {
		delete this.sheet[key];
	}
	//#endregion

	public static getCharacterSections<SectionType extends string = string, ViewType extends string = string>(_view: Optional<ViewType>): SectionType[] | undefined {
		return undefined;
	}

	public getActiveSections(): SectionType[] {
		const PlayerCharacter = this.constructor as typeof CharacterBase;
		return PlayerCharacter.getCharacterSections<SectionType, ViewType>(this.getSheetValue<ViewType>("activeView"))
			?? this.getSheetValue<SectionType[]>("activeSections")
			?? PlayerCharacter.getCharacterSections("Combat") ?? [];
	}

	public getSheetMacros(type: "attack" | "spell"): DiceMacroBase[];
	public getSheetMacros<User extends { id:string; macros: MacroBase[]; }>(type: "user", macroUser: Optional<User>): DiceMacroBase[];
	public getSheetMacros<User extends { id:string; macros: MacroBase[]; }>(type: "attack" | "spell" | "user", macroUser?: Optional<User>): DiceMacroBase[] {
		if (type === "user" && macroUser) {
			const matcher = new StringMatcher(this.name);
			return (macroUser.macros as DiceMacroBase[])
				.filter(macro => matcher.matches(macro.category) && macro.dice && !macro.dialog)
				.map((macro, index) => ({ ...macro, id:`usr-${index}`, prefix:"Macro Roll" }));
		}
		return [];
	}
	public setSheetMacroUser<User extends { id:string; macros: MacroBase[]; }>(macroUser: User): void {
		if (this.getSheetMacros("user", macroUser).length > 0) {
			this.setSheetValue("macroUserId", macroUser.id);
		}else {
			this.removeSheetValue("macroUserId");
		}
	}

	public abstract get gameSystem(): GameSystemCode;
	public abstract get importedFrom(): "Hephaistos" | "JSON" | "Pathbuilder" | "PDF";

	/** Returns a list of sections that have data to render. */
	public abstract getValidSections(): SectionType[];

	/** Returns a list of views that have sections with data to render. */
	public abstract getValidViews(): ViewType[];

	/** Returns the character name used in toHtml(). */
	public abstract toHtmlName(): string;

	/** Returns the character "sheet" formatted in HTML. */
	public abstract toHtml(sections?: SectionType[]): string;

	public toActiveHtml(): string { return this.toHtml(this.getActiveSections()); }

	public abstract save(): Promise<boolean>;
}
