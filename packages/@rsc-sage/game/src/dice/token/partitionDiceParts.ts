import type { TDicePart } from "../dice/DicePart.js";

/**
 * Splits an array of DicePart objects into nested array of DicePart objects that represent separate Dice objects.
 * An XdY dice component w/o a +/- sign starts a new Dice object, and thus starts a new array.
 * A Dice object can have only one test, so if we hit a test while the current array has one, start a new array.
 */
export function partitionDiceParts(diceParts: TDicePart[]): TDicePart[][] {
	let currentDice: TDicePart[];
	const partedDice: TDicePart[][] = [];
	diceParts.forEach(dicePart => {
		if (!currentDice
			|| dicePart.hasDie && !dicePart.sign
			|| dicePart.hasTest && currentDice.find(_dicePart => _dicePart.hasTest)) {
			currentDice = [];
			partedDice.push(currentDice);
		}
		currentDice.push(dicePart);
	});
	return partedDice;
}