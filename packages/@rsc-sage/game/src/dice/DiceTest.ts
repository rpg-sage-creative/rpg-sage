import { Logger } from "@rsc-utils/logger-utils";
import { unpipe } from "@rsc-utils/quoted-string-utils";
import { unwrap } from "@rsc-utils/string-utils";
import type { TokenData, TokenParsers } from "@rsc-utils/token-string-utils";
import type { EnumLike, Optional } from "@rsc-utils/type-utils";
import { createTestRegExp } from "../utils/createTestRegExp.js";

/**
 * Built-in default values for testing two numbers.
 * The alpha versions are purely convenience for users on mobile devices to help them avoid switching keyboards to access =, <, > keys.
 */
const DiceTestRegExp = createTestRegExp(["gteq","gte","gt","lteq","lte","lt","eq","=","==",">=",">","<=","<"]);
// const DiceTestRegExp = /(gteq|gte|gt|lteq|lte|lt|eq|=+|>=|>|<=|<)\s*(\d+|\|\|\d+\|\|)/i;

export enum DiceTestType {
	None = 0,
	Equal = 1,
	GreaterThan = 2,
	GreaterThanOrEqual = 3,
	LessThan = 4,
	LessThanOrEqual = 5
}

const DieTestTypeAliases = [undefined, "=", ">", ">=", "<", "<="] as const;

/** The target number (and meta) portion of a DiceTest. */
type DiceTestTargetValue = {
	/** wether or not this test should be hidden */
	hidden: boolean;
	/** the value to test against */
	value: number;
};

/** The information about how to test dice results for success/failure and how to display that in the output. */
export type DiceTestData<Type extends number = DiceTestType> = DiceTestTargetValue & {
	/** a human readable alternative output */
	alias?: string;
	/** the fundamental test */
	type: Type;
};


type DiceTargetTypeParser<Type extends number> = (value: Optional<string>) => Type;
type DiceTargetValueParser<Type extends number> = (type: Type, value: number) => number;

/** Modified DiceTestData specific to a game system. @todo see if we can do away with this duality. */
export type DiceTargetData<Type extends number> = DiceTestTargetValue & {
	/** Raw token string */
	raw?: string;
	/** Custom Target test type */
	type: Type;
};

/**
 * Finds the DiceTestType for the given matched value from the RegExp.
 * Compares matchValue to (NOT case sensative): ["eq", "=", "gt", ">", "lt", "<", "gteq", "gte", ">=", "lteq", "lte", "<="]
 */
export function parseDiceTestType(matchValue: Optional<string>): DiceTestType {
	if (!matchValue) return DiceTestType.None;
	const testType = matchValue.startsWith("=") ? "=" : matchValue.toLowerCase();
	if (["eq", "="].includes(testType)) {
		return DiceTestType.Equal;
	}
	if (["gt", ">"].includes(testType)) {
		return DiceTestType.GreaterThan;
	}
	if (["lt", "<"].includes(testType)) {
		return DiceTestType.LessThan;
	}
	if (["gteq", "gte", ">="].includes(testType)) {
		return DiceTestType.GreaterThanOrEqual;
	}
	if (["lteq", "lte", "<="].includes(testType)) {
		return DiceTestType.LessThanOrEqual;
	}
	return DiceTestType.None;
}

/**
 * The value is first trimmed, then unwrapped `()` and then unpiped `||`.
 * If an invalid value is given or a non-number is the value, the undefined is returned.
 * Parses the given rawValue for one of the following:
 * - number: 10
 * - piped number: ||10||
 * - wrapped number: (10)
 * - wrapped and piped number: (||10||)
 */
function parseDiceTestTargetValue(rawValue: Optional<string>): DiceTestTargetValue | undefined {
	const trimmed = rawValue?.trim();
	if (trimmed) {
		const { hasPipes, unpiped } = unpipe(unwrap(trimmed, "()"));
		const value = +unpiped;
		if (Number.isFinite(value)) {
			return { value, hidden:hasPipes };
		}
	}

	return undefined;
}

export type HasDiceTestData = {
	test?: DiceTestData;
};

// export type HasDiceTest = {
// 	test?: DiceTest;
// 	hasTest: boolean;
// };

/**
 * Attempts to parse the token into DiceTestData.
 * If successful and valid then the data is set as core.test.
 */
export function appendTestToCore(core: HasDiceTestData, token: TokenData, _index: number, _tokens: TokenData[]): token is TokenData<"test", "testAlias" | "testValue"> {
	const data = DiceTest.parseData(token);
	if (DiceTest.isValidData(data)) {
		core.test = data;
		return true;
	}
	return false;
}

/**
 * A wrapper class for DiceTestData that provides default values and helper functions.
 */
export class DiceTest {
	public constructor(protected data?: DiceTestData) { }

	/** default value: "" */
	public get alias(): string { return this.data?.alias ?? ""; }
	/** default value: false */
	public get isHidden(): boolean { return this.data?.hidden ?? false; }
	/** convenience for: !DiceTest.isValidData(this.data); */
	public get isEmpty(): boolean { return !DiceTest.isValidData(this.data); }
	/** default value: DiceTestType.None */
	public get type(): DiceTestType { return this.data?.type ?? DiceTestType.None; }
	/** default value: 0 */
	public get value(): number { return this.data?.value ?? 0; }

	/**
	 * Tests the value for pass/fail.
	 * If isEmpty, undefined is returned instead.
	 */
	public test(total: number): boolean | undefined {
		// early out, avoid negating the flag
		if (this.isEmpty) {
			return undefined;
		}
		switch (this.type) {
			case DiceTestType.Equal:
				return total === this.value;
			case DiceTestType.GreaterThan:
				return total > this.value;
			case DiceTestType.GreaterThanOrEqual:
				return total >= this.value;
			case DiceTestType.LessThan:
				return total < this.value;
			case DiceTestType.LessThanOrEqual:
				return total <= this.value;
			default:
				Logger.package("@rsc-sage/game").warn(`DiceTest.test(): invalid DiceTestData (%o)`, this.data!);
				return undefined;
		}
	}

	public toJSON() {
		return this.data;
	}

	public toString(leftPad = "", rightPad = ""): string {
		return this.isEmpty
			? ""
			: `${leftPad}${this.alias} ${this.isHidden ? "??" : this.value}${rightPad}`;
	}

	/** The token key/regex used to generate DiceTestData */
	public static getParsers(): TokenParsers {
		return { test:DiceTestRegExp };
	}

	public static createData(type: DiceTestType, value: number, hidden: boolean, alias?: string): DiceTestData {
		if (!alias) {
			alias = DieTestTypeAliases[type];
		}
		return { type, value, hidden, alias };
	}

	/**
	 * Parses the given TokenData into DiceTestData.
	 * If the given token is TokenData<"test">, then DiceTestData is returned.
	 * Otherwise, returns undefined.
	 */
	public static parseData(token: TokenData): DiceTestData | undefined {
		if (token.key === "test") {
			const parsed = parseDiceTestTargetValue(token.matches[1]);
			if (parsed) {
				const type = parseDiceTestType(token.matches[0]);
				return DiceTest.createData(type, parsed.value, parsed.hidden);
			}
		}
		return undefined;
	}

	/** TypeGuards data to ensure it is defined and has a valid type (DiceTestType other than .None) and a finite value. */
	public static isValidData(data?: DiceTestData): data is DiceTestData {
		return data
			? data.type
				? Number.isFinite(data.value)
				: false
			: false;
	}

	/**
	 * TargetData is a TestData specific to a game system.
	 * This function uses the typeParser to do that.
	 * If one can't be parsed, then undefined is returned.
	 */
	public static parseTargetData<Type extends number = number>(token: TokenData, typeParser: DiceTargetTypeParser<Type>, valueParser?: DiceTargetValueParser<Type>): DiceTargetData<Type> | undefined {
		if (token.key === "target") {
			const parsed = parseDiceTestTargetValue(token.matches[1]);
			if (parsed) {
				const type = typeParser(token.matches[0]);
				const value = valueParser ? valueParser(type, parsed.value) : parsed.value;
				return { type, value, hidden:parsed.hidden, raw:token.token };
			}
		}
		return undefined;
	}

	public static fromTarget<Key extends string, Type extends number>(data: Optional<DiceTargetData<Type> | DiceTestData>, targetEnum: EnumLike<Key, Type>, defTestType: DiceTestType): DiceTestData | undefined {
		if (data) {
			if ("alias" in data && data.alias) {
				const testType = parseDiceTestType(data.alias);
				if (testType) {
					return DiceTest.createData(testType, data.value, data.hidden);
				}
			}
			if (data.type in targetEnum) {
				/** @todo figure out all this casting nonsense and try to make it go away ... or simplify it */
				const key = targetEnum[data.type as unknown as keyof typeof targetEnum] as unknown as Key;
				return DiceTest.createData(defTestType, data.value, data.hidden, key.toLowerCase());
			}else {
				Logger.package("@rsc-sage/game").error({ data, targetEnum, defTestType }, `Invalid targetToTest arguments`);
			}
		}
		return data as DiceTestData;
	}

	/** Parses the given TokenData into DiceTestData */
	public static from(token: TokenData): DiceTest {
		return new DiceTest(DiceTest.parseData(token));
	}

	public static readonly EmptyTest = new DiceTest();
}