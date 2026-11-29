
export type DateLike = {
	/** The year as a number, not truncated ('99 for 1999 or '26 for 2026). */
	getFullYear(): number;

	/** The month as a number between 0 and 11 (January to December). */
	getMonth(): number;

	/** The date as a number between 1 and 31. */
	getDate(): number;

	/** A number from 0 to 23 (midnight to 11pm) that specifies the hour. */
	getHours(): number;

	/** A number from 0 to 59 that specifies the minutes. */
	getMinutes(): number;

	/** A number from 0 to 59 that specifies the seconds. */
	getSeconds(): number;

	/** A number from 0 to 999 that specifies the milliseconds. */
	getMilliseconds(): number;

	/** The time as milliseconds from epoch. */
	getTime(): number;
};

export type DateStrings = {
	/** 4 digit year */
	year: string;

	/** two digit month, 01 to 12 */
	month: string;

	/** two digit day of month */
	day: string;

	/** 2 digit hour; 24 hour clock */
	hours: string;

	/** 2 digit minutes */
	minutes: string;

	/** 2 digit seconds */
	seconds: string;

	/** 3 digit milliseconds */
	milli: string;

	/** `${year}-${month}-${day}` */
	date: string;

	/** `${hours}:${minutes}:${seconds}.${milli}` */
	time: string;

	/** `${date} ${time}` */
	dateTime: string;
};