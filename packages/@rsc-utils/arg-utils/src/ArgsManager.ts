import { QuotedContentRegExp, dequote } from "@rsc-utils/quoted-string-utils";
import { tokenize, type TokenParsers } from "@rsc-utils/token-string-utils";
import { isDefined, parseEnum, type EnumLike, type OrUndefined } from "@rsc-utils/type-utils";
import { WhitespaceRegExp } from "@rsc-utils/whitespace-string-utils";
import { FlagArgRegExp, parseFlagArg } from "./parseFlagArg.js";
import { IncrementArgRegExp, parseIncrementArg } from "./parseIncrementArg.js";
import { KeyValueArgRegExp, parseKeyValueArg } from "./parseKeyValueArg.js";
import type { FlagArg, IncrementArg, KeyValueArg, ValueArg } from "./types.js";

type Arg<T extends string, U extends string> = FlagArg<T> | IncrementArg<T, U> | KeyValueArg<T, U> | ValueArg<T>;

/** Type guard: narrows an Arg to its FlagArg member. */
export function isFlagArg<T extends string>(arg: Arg<T, any>): arg is FlagArg<T> {
	return arg.isFlag === true;
}

/** Type guard: narrows an Arg to its IncrementArg member. */
export function isIncrementArg<T extends string, U extends string>(arg: Arg<T, any>): arg is IncrementArg<T, U> {
	return arg.isIncrement === true;
}

/** Type guard: narrows an Arg to its KeyValueArg member. */
export function isKeyValueArg<T extends string, U extends string>(arg: Arg<T, any>): arg is KeyValueArg<T, U> {
	return arg.isKeyValue === true;
}

/** Type guard: narrows an Arg to its ValueArg member. */
export function isValueArg<T extends string>(arg: Arg<T, any>): arg is ValueArg<T> {
	return arg.isValue === true;
}

function parseValueArg<T extends string>(raw: T, index: number): OrUndefined<ValueArg<T>> {
	if (raw?.trim()) {
		const dequoted = dequote(raw);
		const value = dequoted === "" ? null : dequoted as T;
		return { raw, index, isValue:true, value }
	}
	return undefined;
}

/** Parses the input/index to ArgData. */
function parseArg<T extends string, U extends string>(arg: T, index: number): OrUndefined<Arg<T, U>> {
	return parseKeyValueArg<T, U>(arg, index)
		?? parseIncrementArg<T, U>(arg, index)
		?? parseFlagArg<T>(arg, index)
		?? parseValueArg<T>(arg, index);
}

export class ArgsManager<T extends string = string> {
	// created as/if needed
	#flagArgs?: FlagArg<T>[];
	#incrementArgs?: IncrementArg<T, any>[];
	#keyValueArgs?: KeyValueArg<T, any>[];
	#valueArgs?: ValueArg<T>[];

	// created in constructor
	#args: Arg<T, string>[];
	#strings: string[];

	public constructor(raw?: string[]) {
		// store original input
		this.#strings = raw?.slice() ?? [];
		// we do not want to include blank strings as args; they are separators
		this.#args = raw?.filter(s => s?.trim()).map(parseArg) as Arg<T, any>[] ?? [];
	}

	// public [Symbol.]

	/** Returns the count of defined Args. This may differ from the count of the original (raw) string array. */
	public get length(): number {
		return this.#args.length;
	}

	/** Returns an array of all the Args. */
	public args(): Arg<T, string>[] {
		return this.#args.slice();
	}

	/** Sends all ValueArgs to parseEnum and returns only valid (defined) results. */
	public enumValues<K extends string = string, V extends number = number>(enumLike: EnumLike<K, V>): V[] {
		return this.valueArgs().map(arg => parseEnum(enumLike, arg.value)).filter(isDefined);
	}

	/** Returns KeyValueArg for the first key found. */
	public findKeyValueArg<U extends string = string>(key: Lowercase<string>, ...additionalKeys: Lowercase<string>[]): OrUndefined<KeyValueArg<T, U>>;
	public findKeyValueArg(...keys: Lowercase<string>[]): OrUndefined<KeyValueArg> {
		const keyValueArgs = this.keyValueArgs();
		for (const key of keys) {
			const arg = keyValueArgs.find(arg => arg.keyLower === key);
			if (arg) {
				return arg;
			}
		}
		return undefined;
	}

	/** Returns all FlagArg (.isFlag === true). */
	public flagArgs(): FlagArg<T>[] {
		this.#flagArgs ??= this.#args.filter(isFlagArg<T>);
		return this.#flagArgs.slice();
	}

	/** Returns true if a flag is found that has any of the given keys. Flag keys are the flag with the first 1 or 2 dashes removed. */
	public hasFlag(key: Lowercase<string>, ...additionalKeys: Lowercase<string>[]): boolean;
	public hasFlag(...keys: Lowercase<string>[]): boolean {
		return this.#args.some(arg => arg.isFlag && keys.includes(arg.keyLower));
	}

	/** Returns all IncrementArg (.isIncrement === true), optionally filtering by the given keys. */
	public incrementArgs<U extends string = string>(...keys: Lowercase<string>[]): IncrementArg<T, U>[] {
		this.#incrementArgs ??= this.#args.filter(isIncrementArg<T, U>);
		if (keys.length && this.#incrementArgs.length) {
			const lowers = keys.map(key => key.toLowerCase());
			return this.#incrementArgs.filter(arg => lowers.includes(arg.keyLower));
		}
		return this.#incrementArgs.slice();
	}

	/** Returns all KeyValueArg (.isKeyValue === true), optionally filtering by the given keys. */
	public keyValueArgs<U extends string = string>(...keys: Lowercase<string>[]): KeyValueArg<T, U>[] {
		this.#keyValueArgs ??= this.#args.filter(isKeyValueArg<T, U>);
		if (keys.length && this.#keyValueArgs.length) {
			const lowers = keys.map(key => key.toLowerCase());
			return this.#keyValueArgs.filter(arg => lowers.includes(arg.keyLower));
		}
		return this.#keyValueArgs.slice();
	}

	/** Returns all args that are _NOT_ KeyValueArg objects. Used for convenient splitting of args into key/value or simply value. */
	public nonKeyValueArgs() {
		return this.#args.filter(arg => !arg.isKeyValue);
	}

	/** Returns all args that are _NOT_ KeyValueArg objects. Used for convenient splitting of args into key/value or simply value. */
	public nonKeyValueStrings() {
		return this.nonKeyValueArgs().map(arg => arg.isValue ? arg.value : arg.raw);
	}

	/** Returns the original (raw) string array. */
	public raw(): string[] {
		return this.#strings.slice();
	}

	/** Returns all ValueArg (.isValue === true). */
	public valueArgs(): ValueArg<T>[] {
		this.#valueArgs ??= this.#args.filter(isValueArg<T>);
		return this.#valueArgs.slice();
	}

	/** Splits the given value into arguments by tokenizing it and then creating an ArgsManager from the resulting array. */
	public static from<T extends string = string>(value: string, additionalParsers?: TokenParsers): ArgsManager<T>;

	/** Creates an ArgsManager with a copy of the given values. */
	public static from<T extends string = string>(values: ArrayLike<string> | Iterable<string>): ArgsManager<T>;

	/** Creates a copy of the given ArgsManager. */
	public static from<T extends string = string>(other: ArgsManager<T>): ArgsManager<T>;

	public static from<T extends string = string>(content: string | ArrayLike<string> | Iterable<string> | ArgsManager<T>, additionalParsers: TokenParsers = {}): ArgsManager<T> {
		if (!content) {
			return new ArgsManager<T>();
		}

		if (typeof(content) !== "string") {
			const values = Array.from("raw" in content ? content.raw() : content);
			return new ArgsManager<T>(values);
		}

		const trimmed = content.trim();
		if (!trimmed.length) {
			return new ArgsManager<T>();
		}

		const parsers: TokenParsers = {
			flagArg: FlagArgRegExp,
			incrementArg: IncrementArgRegExp,
			keyValueArg: KeyValueArgRegExp,
			spaces: WhitespaceRegExp,
			quotes: QuotedContentRegExp,
			...additionalParsers
		};

		const raw = tokenize(trimmed, parsers).map(token => token.token);
		return new ArgsManager(raw);
	}

}
