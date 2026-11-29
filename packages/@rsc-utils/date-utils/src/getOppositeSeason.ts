import { Season, TemperateSeason, TropicalSeason } from "./enums.js";

/**
 * Returns the "opposite" season to the one given.
 * Assumes a valid numeric Season value is given.
 * An invalid value will return undefined.
 */
export function getOppositeSeason(season: Season): Season;
export function getOppositeSeason(season: TemperateSeason): TemperateSeason;
export function getOppositeSeason(season: TropicalSeason): TropicalSeason;
export function getOppositeSeason(season: number): Season | undefined;
export function getOppositeSeason<T extends Season>(season: T): T | undefined {
	switch (season) {
		case Season.Winter: return Season.Summer as T;
		case Season.Spring: return Season.Fall as T;
		case Season.Summer: return Season.Winter as T;
		case Season.Fall: return Season.Spring as T;
		case Season.Wet: return Season.Dry as T;
		case Season.Dry: return Season.Wet as T;
		default: return undefined;
	}
}
