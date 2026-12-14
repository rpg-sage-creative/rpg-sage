/*
This is where we are going to manage ensuring an individual die roll has a minimum / maximum value.
Current working term is threshold.
Top Threshold is the HIGHEST value you can get, regardless of the rolled value.
Bottom Threshold is the LOWEST value you can get, regardless of the rolled value.
Working codes are tt and bt.
Ex: [1d8tt7] would mean that when an 8 is rolled, a value of 7 would be used.
Ex: [1d8bt2] would mean that when a 1 is rolled, a value of 2 would be used.
*/

import type { TokenData, TokenParsers } from "@rsc-utils/token-string-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { DiceManipulation, type DiceManipulationArgs } from "./DiceManipulation.js";

const DiceThresholdRegExp = /([bt]t)\s*(\d+)/i;

type DiceThresholdTokenData = TokenData<"threshold"> & { matches:[string, string]; };

export enum DiceThresholdType {
	None = 0,
	BottomThreshold = 1,
	TopThreshold = 2
}

/** The information about how manipulate rolls to meet the threshold. */
export type DiceThresholdData = {
	/** the fundamental action */
	type: DiceThresholdType;
	/** the value used for the threshold */
	value: number;
	/** a human readable alternative for output */
	alias?: string;
};

export class DiceThreshold extends DiceManipulation<DiceThresholdData> {

	public get alias(): string { return this.data?.alias ?? ""; }
	public get type(): DiceThresholdType { return this.data?.type ?? DiceThresholdType.None; }
	public get value(): number { return this.data?.value ?? 0; }

	public manipulateRolls(args: DiceManipulationArgs): void {
		if (!this.isEmpty) {
			args.notDropped.forEach(roll => {
				if (this.shouldUpdate(roll.threshold ?? roll.value)) {
					roll.threshold = this.value;
					if (this.type === DiceThresholdType.TopThreshold) {
						roll.isAboveThreshold = true;
					}else {
						roll.isBelowThreshold = true;
					}
				}
			});
		}
	}

	public shouldUpdate(value: number): boolean {
		if (!this.isEmpty) {
			switch(this.type) {
				case DiceThresholdType.TopThreshold: return value > this.value;
				case DiceThresholdType.BottomThreshold: return value < this.value;
				case DiceThresholdType.None: return false;
			}
		}
		return false;
	}

	public override toJSON() {
		return this.data;
	}

	/** Generates string output for the given DiceThresholdData */
	public toString(leftPad = "", rightPad = "") {
		if (this.isEmpty) {
			return ``;
		}
		if (["bt", "tt"].includes(this.alias)) {
			return `${leftPad}${this.alias}${this.value}${rightPad}`;
		}
		return `${leftPad}(${this.alias})${rightPad}`;
	}

	/** The token key/regex used to generate ThresholdData */
	public static getParsers(): TokenParsers {
		return { threshold:DiceThresholdRegExp };
	}

	/** Parses the given TokenData into ThresholdData */
	public static parseData(token: Optional<TokenData | DiceThresholdTokenData>): DiceThresholdData | undefined {
		if (token?.key === "threshold") {
			const alias = token.matches[0].toLowerCase().slice(0, 2);
			const type = [null, "bt", "tt"].indexOf(alias);
			const value = +token.matches[1];
			return { alias, type, value };
		}
		return undefined;
	}

	/** Returns an instance of DiceThreshold, creates a new instance from data, or returns undefined. */
	public static instanceOrUndefined(value?: DiceThresholdData | DiceThreshold): DiceThreshold | undefined {
		if (value) {
			return value instanceof DiceThreshold ? value : new DiceThreshold(value);
		}
		return undefined;
	}

}
