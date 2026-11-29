/** Represents the 0 index based values returned from a DateLike .getDay(). */
export enum Day {
	Sunday,
	Monday,
	Tuesday,
	Wednesday,
	Thursday,
	Friday,
	Saturday
}

export enum DayNight {
	Day,
	Night
}

export enum Hemisphere {
	Northern,
	Southern
}

/** Represents the 0 index based values returned from a DateLike .getMonth(). */
export enum Month {
	January,
	February,
	March,
	April,
	May,
	June,
	July,
	August,
	September,
	October,
	November,
	December
}

export enum Season {
	Winter = 1,
	Spring = 2,
	Summer = 3,
	Fall = 4,
	Wet = 5,
	Dry = 6
}

/** The values 1-4 make this enum compatible with the Season enum. */
export enum TemperateSeason {
	Winter = 1,
	Spring = 2,
	Summer = 3,
	Fall = 4
}

/** The values 5 and 6 make this enum compatible with the Season enum. */
export enum TropicalSeason {
	Wet = 5,
	Dry = 6
}
