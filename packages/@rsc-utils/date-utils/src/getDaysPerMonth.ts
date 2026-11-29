/**
 * Returns an array of days per month.
 * When a date or year is given, February reflects that year's leap status; without one it stays at 28.
 */
export function getDaysPerMonth(dateOrYear?: Date | number): number[] {
	const year = typeof(dateOrYear) === "number" ? dateOrYear : dateOrYear?.getFullYear();
	// Gregorian rule: every 4th year, except centuries that are not divisible by 400.
	const isLeapYear = year !== undefined && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

	return [
		31, /* January */
		isLeapYear ? 29 : 28, /* February */
		31, /* March */
		30, /* April */
		31, /* May */
		30, /* June */
		31, /* July */
		31, /* August */
		30, /* September */
		31, /* October */
		30, /* November */
		31  /* December */
	];
}
