import { numberOrUndefined } from "@rsc-utils/number-utils";
import type { TypedRegExp } from "@rsc-utils/regexp-utils";

/*
In text, bulk is represented as a number, or as a number with "L" (for light), or as a dash "-" (for negligible).
We know that negligible is technically zero, so we represent it with 0 exactly.
We know that 10 light bulk is 1 bulk, so we represent it with 0.1 exactly.
*/

type Units = `${number}`;
type L = "L" | "l";

/** matches bulk values: allows numbers greater than 0 (no leading 0s) with an optional L/l; allows spaces but no other characters */
const ValidBulkRegExp = /^\s*(?<units>[1-9]\d*)\s*(?<light>L?)\s*$/i as TypedRegExp<{ units:Units; light?:L }>;

/** matches the number of light bulk units; allows spaces but no other characters */
const ValidLightBulkRegExp = /^\s*(?<units>[1-9]\d*)\s*(?<light>L)\s*$/i as TypedRegExp<{ units:Units; light:L }>;

export class BulkP20 {
	/** Creates an empty/negligible bulk object */
	public constructor();
	/** Creates a bulk object that represents the given bulk */
	public constructor(bulk?: number | string);
	public constructor(bulk?: number | string) {
		this.isInvalid = false;
		this.isNegligible = false;
		this.isLight= false;
		this.lightBulk = 0;
		this.wholeBulk = 0;
		this.numberValue = 0;
		this.stringValue = "";
		if (bulk !== undefined) {
			if (BulkP20.isValidBulk(bulk)) {
				this.lightBulk = BulkP20.toLightBulk(bulk);
				this.wholeBulk = BulkP20.toWholeBulk(bulk);
			}else {
				this.isInvalid = true;
			}
		}
		this.updateValues();
	}

	/** Ensures that changes to the light/whole units get reflected by the flags and number/string values */
	private updateValues(): void {
		const stringParts: string[] = [];
		if (this.wholeBulk) {
			stringParts.push(`${this.wholeBulk} Bulk`);
		}
		if (this.lightBulk) {
			if (this.wholeBulk) {
				stringParts.push(`${this.lightBulk} light`);
			}else if (this.lightBulk > 1) {
				stringParts.push(`${this.lightBulk}L`);
			}else {
				stringParts.push("L");
			}
		}
		this.isNegligible = this.wholeBulk === 0 && this.lightBulk === 0;
		this.isLight = this.wholeBulk === 0 && this.lightBulk === 1;
		this.numberValue = this.wholeBulk + this.lightBulk * 0.1;
		this.stringValue = stringParts.join(", ") || "—"; // emdash
	}

	/**************************************************************************************************************************/
	// Properties

	/** true if the BulkP20 was created from an invalid bulk value. */
	public isInvalid: boolean;
	public isNegligible: boolean;
	public isLight: boolean;
	public lightBulk: number;
	public wholeBulk: number;
	public numberValue: number;
	public stringValue: string;

	/**************************************************************************************************************************/
	//#region Instance Methods

	/** Add all the given bulk values to this bulk. */
	public add(...bulks: BulkP20[]): void;
	/** Add the given bulk to this bulk {count} times. */
	public add(bulk: BulkP20, count: number): void;
	public add(...args: (BulkP20 | number)[]): void {
		// do we have the bulk/count overload?
		if (typeof (args[1]) === "number" && args[0] instanceof BulkP20) {
			const bulk = args[0];
			const count = args[1];
			this.lightBulk += bulk.lightBulk * count;
			this.wholeBulk += bulk.wholeBulk * count;
			this.updateValues();

		// process an array of bulks
		} else {
			args.forEach(bulk => {
				if (BulkP20.isBulk(bulk)) {
					this.lightBulk += bulk.lightBulk;
					this.wholeBulk += bulk.wholeBulk;
				}
			});
			this.updateValues();
		}
	}

	/** Creates a new BulkP20 instance with the value of this instance. */
	public clone(): BulkP20 {
		return this.multiply(1);
	}

	/** Creates a new BulkP20 object with the value of this one multiplied {count} times. */
	public multiply(count: number): BulkP20 {
		const bulk = new BulkP20();
		for (let i = count; i > 0; i--) {
			bulk.add(this);
		}
		return bulk;
	}

	/** Returns the string value that represents this bulk. */
	public toString(): string {
		return this.stringValue;
	}

	//#endregion

	/**************************************************************************************************************************/
	//#region Static Methods

	/** Creates a new BulkP20 object by adding all the given bulks together. */
	public static from(...bulks: BulkP20[]): BulkP20 {
		const bulk = new BulkP20();
		bulk.add(...bulks.filter(BulkP20.isBulk));
		return bulk;
	}

	/** TypeGuard for BulkP20 instances. */
	public static isBulk(bulk: unknown): bulk is BulkP20 {
		return bulk instanceof BulkP20;
	}

	/** TypeGuard for strict "L" or 0.1 as a light bulk unit. */
	public static isLight(bulk: unknown): bulk is 0.1 | L {
		return bulk === "L"
			|| bulk === "l" // allow lowercase
			|| bulk === 0.1;
	}

	/** TypeGuard for strict dash/embash or 0 as a negligible bulk unit. */
	public static isNegligible(bulk: unknown): bulk is "-" | "—" | 0 {
		return bulk === "-" // dash
			|| bulk === "—" // emdash
			|| bulk === 0;
	}

	/** TypeGuard for valid bulk values: "L" (or 0.1), "-" (or emdash or 0), integer > 0, or `${intgeger > 0}L` */
	public static isValidBulk(bulk: unknown): bulk is number | L | `${Units}${L}` {
		// light and negligible test exact values
		if (BulkP20.isLight(bulk) || BulkP20.isNegligible(bulk)) return true;

		// single typeof
		switch(typeof(bulk)) {
			// any integer over 0 is valid
			case "number": return Number.isInteger(bulk) && bulk > 0;
			// any string that matches the regexp is valid
			case "string": return ValidBulkRegExp.test(bulk);
			// all other values are false
			default: return false;
		}
	}

	/** Returns how many Light bulk units there are. */
	public static toLightBulk(bulk: number | string): number {
		// if a single Light Bulk, return it as 1
		if (BulkP20.isLight(bulk)) {
			return 1;
		}

		if (typeof(bulk) === "number") return 0;

		// match against the regexp
		const match = ValidLightBulkRegExp.exec(bulk);
		return match ? +match.groups.units : 0;
	}

	/** Returns how many bulk units there are. */
	public static toWholeBulk(bulk: number | string): number {
		// negligible and light bulk don't have whole bulk units
		if (BulkP20.isNegligible(bulk) || BulkP20.isLight(bulk)) {
			return 0;
		}

		// don't allow negative bulk
		if (typeof(bulk) === "number") return Math.max(bulk, 0);

		// ensure we have a number string
		return numberOrUndefined(bulk.trim()) ?? 0;
	}

	/** Returns the Bulk as expected to be written. @TODO include a superscript indicator that this was invalid. */
	public static toString(bulk: number | string): string {
		if (BulkP20.isNegligible(bulk)) {
			return "—"; // emdash
		}

		const light = BulkP20.toLightBulk(bulk);
		if (light) {
			return light > 1 ? `${light}L` : "L";
		}

		return BulkP20.toWholeBulk(bulk).toString();
	}

	//#endregion

}
