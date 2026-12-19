import { describe, expect, test } from "vitest";
import type { HasPostCurrency } from "../../../../../build/sage-lib/sage/commands/admin/PostCurrency.js";
import type { RenderableContent } from "@rsc-utils/render-utils";
import { ZERO_WIDTH_SPACE } from "@rsc-utils/string-utils";
import { addPostCurrencyEvent, removePostCurrency, renderPostCurrency, togglePostCurrency } from "../../../../../build/sage-lib/sage/commands/admin/PostCurrency.js";

const SF1 = "123456789012345678";
const SF2 = "234567890123456789";

const renderStub = (lines: string[]) => ({ append: (content: string) => { lines.push(content); } }) as unknown as RenderableContent;

describe("PostCurrency bookkeeping", () => {

	describe("addPostCurrencyEvent", () => {

		test("creates a currency under the lowercased key with name/description defaults", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			expect(addPostCurrencyEvent(holder, { key: "Gold", name: "Gold Pieces" })).toBe(true);
			expect(Object.keys(holder.postCurrency)).toEqual(["gold"]);
			expect(holder.postCurrency.gold).toEqual({ key: "gold", name: "Gold Pieces", events: [], totals: [] });
		});

		test("the name defaults to the key when omitted", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp" });
			expect(holder.postCurrency.gp.name).toBe("gp");
		});

		test("an increment creates the first event", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 });
			expect(holder.postCurrency.gp.events).toHaveLength(1);
			expect(holder.postCurrency.gp.events[0].increments).toEqual([{ postType: "dialog", increment: 1 }]);
		});

		test("an identical increment does not create another event and reports no change", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 });
			expect(addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 })).toBe(false);
			expect(holder.postCurrency.gp.events).toHaveLength(1);
		});

		test("a changed increment unshifts a new event and closes the old one with endTs", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 });
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 2 });
			expect(holder.postCurrency.gp.events).toHaveLength(2);
			expect(typeof holder.postCurrency.gp.events[1].endTs).toBe("number"); // [0] is the newest
			expect(holder.postCurrency.gp.events[0].increments).toEqual([{ postType: "dialog", increment: 2 }]);
		});

		test("resetCounts clears the old events before re-adding", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 });
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 2, resetCounts: true });
			expect(holder.postCurrency.gp.events).toHaveLength(1);
			expect(holder.postCurrency.gp.events[0].increments).toEqual([{ postType: "dialog", increment: 2 }]);
		});

		test("QUIRK: recalculateTotals with existing counts but no increment change crashes — events are cleared, isDifferent stays false so nothing is unshifted, and logPostsWithOne reads events[0].userCounts of an empty array", () => {
			const holder: HasPostCurrency = {
				postCurrency: {
					gp: {
						key: "gp", name: "gp",
						events: [{ increments: [], userCounts: [{ userId: SF1, channelId: SF2, postType: "dialog" as const, count: 5 }], beginTs: 0 }],
						totals: [],
					},
				},
			};
			expect(() => addPostCurrencyEvent(holder, { key: "gp", recalculateTotals: true })).toThrow(TypeError);
		});

		test("recalculateTotals with a changed increment re-logs the old counts into the new event and refreshes totals", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 1 });
			holder.postCurrency.gp.events[0].userCounts.push({ userId: SF1, channelId: SF2, postType: "dialog", count: 5 });
			addPostCurrencyEvent(holder, { key: "gp", dialogIncrement: 2, recalculateTotals: true });
			expect(holder.postCurrency.gp.events).toHaveLength(1);
			expect(holder.postCurrency.gp.events[0].userCounts).toEqual([{ userId: SF1, channelId: SF2, postType: "dialog", count: 5 }]);
			expect(holder.postCurrency.gp.totals).toEqual([{ userId: SF1, dialog: 5, dice: 0, value: 2 }]);
		});

		test("a name change alone reports a change without touching events", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", name: "Gold" });
			expect(addPostCurrencyEvent(holder, { key: "gp", name: "Gold Pieces" })).toBe(true);
			expect(holder.postCurrency.gp.name).toBe("Gold Pieces");
		});

	});

	describe("removePostCurrency / togglePostCurrency", () => {

		test("remove deletes an existing currency (case-insensitive key) and reports it", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp" });
			expect(removePostCurrency(holder, { key: "GP" })).toBe(true);
			expect(holder.postCurrency.gp).toBeUndefined();
		});

		test("remove of a missing currency reports false", () => {
			expect(removePostCurrency({ postCurrency: {} }, { key: "nope" })).toBe(false);
		});

		test("toggle flips disabled and reports it", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp" });
			expect(togglePostCurrency(holder, { key: "gp" })).toBe(true);
			expect(holder.postCurrency.gp.disabled).toBe(true);
			togglePostCurrency(holder, { key: "gp" });
			expect(holder.postCurrency.gp.disabled).toBe(false);
		});

		test("toggle of a missing currency reports false", () => {
			expect(togglePostCurrency({ postCurrency: {} }, { key: "nope" })).toBe(false);
		});

	});

	describe("renderPostCurrency", () => {

		test("an empty setup renders the not-setup line", () => {
			const lines: string[] = [];
			renderPostCurrency({ postCurrency: {} }, renderStub(lines), []);
			expect(lines).toEqual(["<b>Post Currency Settings</b>", "[spacer]<i>not setup</i>"]);
		});

		test("an enabled currency renders one line per increment", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", name: "Gold", dialogIncrement: 1 });
			const lines: string[] = [];
			renderPostCurrency(holder, renderStub(lines), []);
			expect(lines).toEqual(["<b>Post Currency Settings</b>", "[spacer]Gold: 1 dialog posts"]);
		});

		test("a disabled currency renders the disabled marker instead of increments", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", name: "Gold", dialogIncrement: 1 });
			togglePostCurrency(holder, { key: "gp" });
			const lines: string[] = [];
			renderPostCurrency(holder, renderStub(lines), []);
			expect(lines).toContain("[spacer]Gold: *disabled*");
		});

		test("players render their totals with mention-safe names", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", name: "Gold", dialogIncrement: 1 });
			const lines: string[] = [];
			renderPostCurrency(holder, renderStub(lines), [{ userId: SF1, name: "@here spam" }]);
			expect(lines).toContain("<b>Post Currency Values</b>");
			// cleanPlayerName inserts a zero-width space after @ to defuse @here pings
			expect(lines).toContain(`[spacer]@${ZERO_WIDTH_SPACE}here spam: 0 Gold`);
		});

		test("a player without totals renders a zero value", () => {
			const holder: HasPostCurrency = { postCurrency: {} };
			addPostCurrencyEvent(holder, { key: "gp", name: "Gold", dialogIncrement: 1 });
			const lines: string[] = [];
			renderPostCurrency(holder, renderStub(lines), [{ userId: SF1, name: "Nobody" }]);
			expect(lines).toContain("[spacer]Nobody: 0 Gold");
		});

	});

});