import { describe, expect, test } from "vitest";
import { calculatePostCurrencyTotals } from "../../build/postCurrency/calculatePostCurrencyTotals.js";
import type { PostCurrencyData, PostCurrencyDataEvent, PostCurrencyIncrement, PostCurrencyUserCount } from "../../build/postCurrency/types.js";

const userId = "100" as `${bigint}`;
const otherUserId = "200" as `${bigint}`;

const count = (over: Partial<PostCurrencyUserCount> = {}): PostCurrencyUserCount => ({
	userId, channelId:"1" as `${bigint}`, postType:"dice", count:0, ...over,
});

const event = (increments: PostCurrencyIncrement[], userCounts: PostCurrencyUserCount[]): PostCurrencyDataEvent => ({
	beginTs:0, increments, userCounts,
});

const data = (...events: PostCurrencyDataEvent[]): PostCurrencyData => ({ key:"k", name:"n", events, totals:[] });

describe("calculatePostCurrencyTotals", () => {

	test("returns an empty array when there are no events", () => {
		expect(calculatePostCurrencyTotals(data())).toEqual([]);
	});

	describe("single postType increments", () => {

		test("divides the matching count by the increment, flooring down", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"dice", increment:2 }], [ count({ count:5 }) ])));
			expect(totals).toEqual([ { userId, dialog:0, dice:5, value:2 } ]);
		});

		test("a count below the increment floors to zero value but still counts", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"dice", increment:10 }], [ count({ count:5 }) ])));
			expect(totals[0]).toEqual({ userId, dialog:0, dice:5, value:0 });
		});

		test("only the increment's own postType subtotal feeds value", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"dice", increment:1 }], [
				count({ count:3 }),
				count({ postType:"dialog", count:4 }),
			])));
			// dialog is unvalued here (no matching increment), so it lands in the dice/dialog counts but value only sees dice
			expect(totals[0]).toEqual({ userId, dialog:4, dice:3, value:3 });
		});

	});

	describe("all increments", () => {

		test("combines dialog and dice before dividing", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:3 }], [
				count({ count:4 }),
				count({ postType:"dialog", count:5 }),
			])));
			expect(totals[0]).toEqual({ userId, dialog:5, dice:4, value:3 });
		});

		test("matches every postType", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:1 }], [
				count({ count:2 }),
				count({ postType:"dialog", count:3 }),
			])));
			expect(totals[0]).toEqual({ userId, dialog:3, dice:2, value:5 });
		});

	});

	describe("invalid increments", () => {

		test("a zero increment yields no value but still counts the posts", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"dice", increment:0 }], [ count({ count:5 }) ])));
			expect(totals[0]).toEqual({ userId, dialog:0, dice:5, value:0 });
		});

		test("a negative increment yields no value but still counts the posts", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:-3 }], [
				count({ count:4 }),
				count({ postType:"dialog", count:5 }),
			])));
			expect(totals[0]).toEqual({ userId, dialog:5, dice:4, value:0 });
		});

		test("a NaN increment yields no value but still counts the posts", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"dice", increment:NaN }], [ count({ count:5 }) ])));
			expect(totals[0]).toEqual({ userId, dialog:0, dice:5, value:0 });
		});

		test("an invalid increment does not poison a valid one in the same event", () => {
			const totals = calculatePostCurrencyTotals(data(event([
				{ postType:"dice", increment:0 },
				{ postType:"dialog", increment:2 },
			], [ count({ count:5 }), count({ postType:"dialog", count:4 }) ])));
			expect(totals[0]).toEqual({ userId, dialog:4, dice:5, value:2 });
		});

	});

	describe("channel filtering", () => {

		test("an increment with a channelId only counts matching channels", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ channelId:"2" as `${bigint}`, postType:"all", increment:1 }], [
				count({ count:7 }),
			])));
			// no increment matched, so the count is unvalued: dice counted, value stays 0
			expect(totals[0]).toEqual({ userId, dialog:0, dice:7, value:0 });
		});

		test("a matching channelId contributes to value", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ channelId:"1" as `${bigint}`, postType:"all", increment:1 }], [
				count({ count:7 }),
			])));
			expect(totals[0]).toEqual({ userId, dialog:0, dice:7, value:7 });
		});

		test("DESIGN: unvalued counts still accrue to their postType subtotal", () => {
			const totals = calculatePostCurrencyTotals(data(event([], [ count({ postType:"dialog", count:9 }) ])));
			expect(totals).toEqual([ { userId, dialog:9, dice:0, value:0 } ]);
		});

	});

	describe("aggregation", () => {

		test("accumulates the same user across multiple events", () => {
			const ev = event([{ postType:"dice", increment:1 }], [ count({ count:2 }) ]);
			const totals = calculatePostCurrencyTotals(data(ev, { ...ev }));
			expect(totals).toEqual([ { userId, dialog:0, dice:4, value:4 } ]);
		});

		test("accumulates the same user across multiple increments in one event", () => {
			const totals = calculatePostCurrencyTotals(data(event([
				{ postType:"dice", increment:1 },
				{ postType:"dialog", increment:1 },
			], [ count({ count:2 }), count({ postType:"dialog", count:3 }) ])));
			expect(totals[0]).toEqual({ userId, dialog:3, dice:2, value:5 });
		});

		test("segregates totals by userId", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:1 }], [
				count({ count:2 }),
				count({ userId:otherUserId, count:3 }),
			])));
			expect(totals.map(total => total.userId).sort()).toEqual([ "100", "200" ]);
		});

	});

	describe("sorting", () => {

		test("DESIGN: sorts ascending by value, then dialog, dice, userId", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:1 }], [
				count({ userId:otherUserId, count:1 }),
				count({ count:5 }),
			])));
			expect(totals.map(total => total.userId)).toEqual([ otherUserId, userId ]);
		});

		test("ties on value break by dialog", () => {
			const totals = calculatePostCurrencyTotals(data(event([{ postType:"all", increment:10 }], [
				count({ userId:otherUserId, count:5 }), // value 0, dice 5
				count({ userId:"300" as `${bigint}`, postType:"dialog", count:5 }), // value 0, dialog 5
			])));
			// both value 0; the dice-only user has dialog 0 so sorts before the dialog user
			expect(totals.map(total => total.userId)).toEqual([ otherUserId, "300" ]);
		});

	});

});
