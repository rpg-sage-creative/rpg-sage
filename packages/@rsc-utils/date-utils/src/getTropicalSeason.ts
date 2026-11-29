import { isDate } from "node:util/types";
import { Hemisphere, TropicalSeason, type Season } from "./enums.js";
import { getOppositeSeason } from "./getOppositeSeason.js";

const TROPICAL_SEASON_PER_MONTH: readonly TropicalSeason[] = [
	TropicalSeason.Dry, TropicalSeason.Dry, TropicalSeason.Dry, TropicalSeason.Dry,
	TropicalSeason.Wet, TropicalSeason.Wet, TropicalSeason.Wet, TropicalSeason.Wet, TropicalSeason.Wet, TropicalSeason.Wet,
	TropicalSeason.Dry, TropicalSeason.Dry
];

/** Returns the Meteorological season that corresponds with the current date in the Nothern hemisphere. */
export function getTropicalSeason(): TropicalSeason;

/** Returns the Meteorological season that corresponds with the given date in the Nothern hemisphere. */
export function getTropicalSeason(date: Date): TropicalSeason;

/** Returns the Meteorological season that corresponds with the current date in the given hemisphere. */
export function getTropicalSeason(hemisphere: Hemisphere): TropicalSeason;

/** Returns the Meteorological season that corresponds with the given date in the given hemisphere. */
export function getTropicalSeason(date: Date, hemisphere: Hemisphere): TropicalSeason;

export function getTropicalSeason(...args: (Date | Hemisphere)[]): TropicalSeason {
	const date = args.find(isDate) ?? new Date();
	const season = TROPICAL_SEASON_PER_MONTH[date.getMonth()]!;

	const hemisphere = args.find(arg => Hemisphere[arg as Hemisphere] !== undefined) as Hemisphere ?? Hemisphere.Northern;
	if (hemisphere === Hemisphere.Northern) {
		return season;
	}

	return getOppositeSeason(season as number as Season) as number as TropicalSeason;
}
