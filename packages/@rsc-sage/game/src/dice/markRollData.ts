import { toSuperscript } from "@rsc-utils/charset-utils";
import type { RollData } from "./types/RollData.js";

/** Mark the value as a dropped value (strike: <s></s>). */
export function markAsDropped(value: number | string): string {
	return `<s>${value}</s>`;
}

/** Mark the value as a max value (bold: <b></b>). */
export function markAsMax(value: number | string): string {
	return `<b>${value}</b>`;
}

/** Mark the value as a min value (italic: <i></i>). */
export function markAsMin(value: number | string): string {
	return `<i>${value}</i>`;
}

const EXPLODED = "ₓ";
const EXPLOSION = "⁺";

const FIXED = "f";
const FIXED_SUPER = "ᶠ";

const INDICATOR_DOWN = "↧";
const INDICATOR_UP = "↥";

/**
 * Adds indicators and markup to the roll so that we have context clues about each roll.
 * Fixed rolls are followed by the {@link FIXED} constant.
 * Exploded rolls are followed by {@link EXPLODED} constant.
 * Explosion rolls are followed by {@link EXPLOSION} constant.
 * If a value exceeds a threshold in either direction, we modify the output as follows:
 * The threshold value is used in place of the roll.
 * Exploded/Explosion indicators follow as normal.
 * A directional indicator follows to tell us if we raised ({@link INDICATOR_UP}) or lowered ({@link INDICATOR_DOWN}) the value to reach the threshold.
 * The original roll is then added as a {@link toSuperscript} number.
 * If the original roll is fixed, the superscript number is followed by the {@link FIXED_SUPER} constant.
 */
export function markRollData(rollData: RollData): void {
	const hasThreshold = !!rollData.isAboveThreshold || !!rollData.isBelowThreshold;

	// final value is threshold ?? value
	const finalValue = rollData.threshold ?? rollData.value;

	// fixed always comes directly after the number that was fixed (not a threshold)
	const fixed = rollData.isFixed && !hasThreshold ? FIXED : "";

	// exploded is next, because we use the final value (threshold when present)
	const exploded = rollData.isExploded ? EXPLODED : "";

	// exploded *causes* explosion
	const explosion = rollData.isExplosion ? EXPLOSION : "";

	// threshold indicator arrow shows which direction we changed the result (up or down)
	const arrow = hasThreshold ? rollData.isAboveThreshold ? INDICATOR_DOWN : INDICATOR_UP : "";

	// original value is a superscript following the indicator arrow
	const originalValue = hasThreshold ? toSuperscript(rollData.value) : "";

	// fixed always comes directly after the number that was fixed (original value is super when a threshold is met)
	const superFixed = hasThreshold && rollData.isFixed ? FIXED_SUPER : "";

	let text = `${finalValue}${fixed}${exploded}${explosion}${arrow}${originalValue}${superFixed}`;

	// now we tag the entire roll output with min/max/dropped html
	// the html gets converted to markdown as needed later

	// you can be max or min, not both
	if (rollData.isMax) {
		text = markAsMax(text);

	}else if (rollData.isMin) {
		text = markAsMin(text);
	}

	// any value can be dropped
	if (rollData.isDropped) {
		text = markAsDropped(text);
	}

	// save output
	rollData.text = text;
}