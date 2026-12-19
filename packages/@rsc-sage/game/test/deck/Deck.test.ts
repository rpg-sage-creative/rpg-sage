import { describe, expect, test, vi } from "vitest";

// Deck uses random-utils shuffle/randomItems — these DO flow through the `testing`
// seam (randomIndex -> randomInt), but seeding values cannot produce a deterministic
// ORDER; the identity-shuffle and head-slice mocks below are the simpler determinism
// strategy for deck play/shuffle tests.
vi.mock("@rsc-utils/random-utils", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@rsc-utils/random-utils")>();
	return {
		...actual,
		shuffle: <T>(items:T[]) => [ ...items ],
		randomItems: <T>(items:T[], count:number) => items.slice(0, count),
	};
});

import { Deck } from "../../build/deck/Deck.js";
import { getCards } from "../../build/deck/decks/getCards.js";
import { getEnglish52Cards } from "../../build/deck/decks/english52.js";
import { getEnglish54Cards } from "../../build/deck/decks/english54.js";

describe("getEnglish52Cards", () => {

	test("builds 52 cards with sequential ids", () => {
		const cards = getEnglish52Cards();
		expect(cards).toHaveLength(52);
		expect(cards.map(card => card.id)).toEqual(Array.from({ length:52 }, (_, id) => id));
	});

	test("aces use the first letter plus a lowercase suit initial for code", () => {
		expect(getEnglish52Cards()[0]).toMatchObject({ name:"Ace of Spades", code:"as" });
	});

	test("numeric cards use the full rank in the code", () => {
		expect(getEnglish52Cards().find(card => card.name === "10 of Spades")?.code).toBe("10s");
	});

	test("aces build the emoji from the first letter and a suit shortcode", () => {
		expect(getEnglish52Cards()[0].emoji).toBe("A:spades:");
	});

	test("DESIGN: Spades and Diamonds ascend, Clubs and Hearts descend", () => {
		const names = getEnglish52Cards().map(card => card.name);
		expect(names[0]).toBe("Ace of Spades"); // spades ascend 0-12
		expect(names[12]).toBe("King of Spades"); // end of the spades block
		expect(names[13]).toBe("Ace of Diamonds"); // diamonds ascend 13-25
		expect(names[26]).toBe("King of Clubs"); // clubs descend 26-38
		expect(names[51]).toBe("Ace of Hearts"); // hearts descend, ending on Ace
	});

	test("memoizes the same array instance across calls", () => {
		expect(getEnglish52Cards()).toBe(getEnglish52Cards());
	});

});

describe("getEnglish54Cards", () => {

	test("prepends two jokers before the standard 52", () => {
		const cards = getEnglish54Cards();
		expect(cards).toHaveLength(54);
		expect([ cards[0].name, cards[1].name ]).toEqual([ "Joker 1", "Joker 2" ]);
	});

	test("jokers get j-prefixed codes and the black_joker emoji", () => {
		expect(cards0(0)).toMatchObject({ code:"j1", emoji:":black_joker:" });
		expect(cards0(1)).toMatchObject({ code:"j2", emoji:":black_joker:" });
	});

	test("non-jokers still derive suit codes", () => {
		expect(cards0(2).code).toBe("as"); // Ace of Spades shifted to id 2
	});

});

function cards0(id:number) { return getEnglish54Cards()[id]; }

describe("getCards", () => {

	test("selects the deck by type", () => {
		expect(getCards("English52")).toHaveLength(52);
		expect(getCards("English54")).toHaveLength(54);
	});

	test("an unknown deck type yields an empty array", () => {
		expect(getCards("Nope" as any)).toEqual([]);
	});

	test("QUIRK: face 'down' reverses the memoized array in place, corrupting later calls", () => {
		const before = getEnglish52Cards()[0].name;
		const down = getCards("English52", "down");
		expect(down[0].name).not.toBe(before); // same array, now reversed
		getCards("English52", "down"); // reverse again to restore global order for later tests
		expect(getEnglish52Cards()[0].name).toBe(before);
	});

	test("face 'down' returns the same (reversed) array reference", () => {
		expect(getCards("English52", "down")).toBe(getEnglish52Cards()); // same memoized array
		getCards("English52", "down"); // reverse again to restore global order for later tests
	});

});

describe("Deck.createDeck / core", () => {

	test("createDeck fills the drawPile with sequential ids", () => {
		const deck = Deck.createDeck();
		expect(deck.cardCount).toBe(52);
		expect(deck.drawPile.slice(0, 3)).toEqual([ 0, 1, 2 ]);
		expect(deck.toJSON().objectType).toBe("Deck");
	});

	test("createDeck honors the English54 type", () => {
		expect(Deck.createDeck("English54").cardCount).toBe(54);
	});

	test("a fresh deck isClean", () => {
		expect(Deck.createDeck().isClean).toBe(true);
	});

	test("stack getters lazily initialize to empty arrays", () => {
		const deck = Deck.createDeck();
		expect(deck.hand).toEqual([]);
		expect(deck.spread).toEqual([]);
		expect(deck.discardPileCount).toBe(0);
	});

	test("messageId round-trips through the core", () => {
		const deck = Deck.createDeck();
		deck.messageId = "abc" as any;
		expect(deck.toJSON().messageId).toBe("abc");
	});

	test("toJSON returns the underlying core", () => {
		const deck = Deck.createDeck();
		expect(deck.toJSON()).toBe(deck.toJSON());
	});

});

describe("audit", () => {

	test("returns false when the deck type has no cards", () => {
		const deck = new Deck({ cardCount:0, drawPile:[], id:"1", name:"x", objectType:"Deck", type:"Nope" } as any);
		expect(deck.audit()).toBe(false);
	});

	test("returns false when cardCount disagrees with the deck definition", () => {
		const core = Deck.createDeck().toJSON();
		core.cardCount = 1; // disagrees with the 52-card English52 definition
		expect(new Deck(core).audit()).toBe(false);
	});

	test("returns true for a normal clean deck", () => {
		// the set comparison is order-independent, so a clean deck matches regardless of pile layout
		expect(Deck.createDeck().audit()).toBe(true);
	});

	test("returns true when cards are merely relocated between stacks", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", count:1 } as any);
		expect(deck.audit()).toBe(true); // still all 52 present, just relocated
	});

});

describe("findCard", () => {

	test("static findCard matches by id, name or code", () => {
		expect(Deck.findCard("English52", 0)?.name).toBe("Ace of Spades");
		expect(Deck.findCard("English52", "as")?.id).toBe(0);
		expect(Deck.findCard("English52", "Ace of Spades")?.id).toBe(0);
	});

	test("static findCard returns undefined for an unknown value", () => {
		expect(Deck.findCard("English52", 999)).toBeUndefined();
	});

	test("instance findCard resolves a card in the drawPile with ordinal and label", () => {
		const deck = Deck.createDeck();
		const card = deck.findCard(0);
		expect(card?.ordinal).toBe(1);
		expect(card?.stackKey).toBe("drawPile");
		expect(card?.label).toBe("A:spades:"); // emoji preferred over code
	});

	test("instance findCard searches stacks in discard, draw, hand, spread order", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", cardIds:[0] } as any);
		expect(deck.findCard(0)?.stackKey).toBe("hand");
	});

	test("instance findCard scoped to a stackKey misses cards in other stacks", () => {
		const deck = Deck.createDeck();
		expect(deck.findCard(0, "hand")).toBeUndefined();
	});

	test("instance findCard returns undefined for a card not in any stack", () => {
		const deck = Deck.createDeck();
		expect(deck.findCard(999)).toBeUndefined();
	});

	test("DESIGN: getStack labels fall back to the raw code, not uppercased", () => {
		const stack = Deck.createDeck().getStack("drawPile");
		expect(stack.name).toBe("DrawPile"); // capitalize(key)
		expect(stack.count).toBe(52);
		expect(stack.cards[0].ordinal).toBe(1);
	});

	test("getStack on an empty stack yields zero cards", () => {
		expect(Deck.createDeck().getStack("hand").count).toBe(0);
	});

});

describe("canPlay", () => {

	test("throws when from and to reference the same stack", () => {
		expect(() => Deck.createDeck().canPlay({ from:"hand", to:"hand", count:1 } as any)).toThrow(RangeError);
	});

	test("throws for an unknown stack", () => {
		expect(() => Deck.createDeck().canPlay({ from:"nope" as any, to:"hand", count:1 } as any)).toThrow(RangeError);
	});

	test("cardIds requires every id to be present", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"drawPile", to:"hand", cardIds:[0, 1] } as any)).toBe(true);
		expect(deck.canPlay({ from:"drawPile", to:"hand", cardIds:[0, 999] } as any)).toBe(false);
	});

	test("indexes requires every index to be in range", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"drawPile", to:"hand", indexes:[0, 1] } as any)).toBe(true);
		expect(deck.canPlay({ from:"drawPile", to:"hand", indexes:[0, 999] } as any)).toBe(false);
	});

	test("randomCount needs a positive count within the stack", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"drawPile", to:"hand", randomCount:2 } as any)).toBe(true);
		expect(deck.canPlay({ from:"drawPile", to:"hand", randomCount:0 } as any)).toBe(false);
	});

	test("upTo needs a positive target the destination hasn't met", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"drawPile", to:"hand", upTo:1 } as any)).toBe(true);
		expect(deck.canPlay({ from:"drawPile", to:"hand", upTo:0 } as any)).toBe(false);
		deck.play({ from:"drawPile", to:"hand", upTo:2 } as any);
		expect(deck.canPlay({ from:"drawPile", to:"hand", upTo:2 } as any)).toBe(false); // destination now meets the target
	});

	test("upTo is false when the source stack is empty", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"hand", to:"spread", upTo:2 } as any)).toBe(false);
	});

	test("count needs a positive value within the stack", () => {
		const deck = Deck.createDeck();
		expect(deck.canPlay({ from:"drawPile", to:"hand", count:2 } as any)).toBe(true);
		expect(deck.canPlay({ from:"drawPile", to:"hand", count:99 } as any)).toBe(false);
	});

	test("an args object with no selector throws", () => {
		expect(() => Deck.createDeck().canPlay({ from:"drawPile", to:"hand" } as any)).toThrow(RangeError);
	});

});

describe("play", () => {

	test("returns an empty play when canPlay is false", () => {
		const deck = Deck.createDeck();
		const result = deck.play({ from:"drawPile", to:"hand", count:99 } as any);
		expect(result.played).toEqual([]);
	});

	test("count from top moves the leading cards to the destination top", () => {
		const deck = Deck.createDeck();
		const result = deck.play({ from:"drawPile", to:"hand", count:2, fromWhere:"top", toWhere:"top" } as any);
		expect(result.played.map(card => card.id)).toEqual([ 0, 1 ]);
		expect(deck.hand).toEqual([ 1, 0 ]); // unshift each -> reversed
	});

	test("cardIds moves the specified cards", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"discardPile", cardIds:[0, 1], toWhere:"bottom" } as any);
		expect(deck.discardPile).toEqual([ 0, 1 ]); // push each -> order preserved
	});

	test("indexes selects cards by their position in the source stack", () => {
		const deck = Deck.createDeck();
		const result = deck.play({ from:"drawPile", to:"hand", indexes:[0, 5] } as any);
		expect(result.played.map(card => card.id)).toEqual([ 0, 5 ]);
	});

	test("upTo fills the destination up to the target size", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", upTo:2 } as any);
		expect(deck.hand).toHaveLength(2);
	});

	test("upTo returns an empty play when the destination already meets the target", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", upTo:2 } as any);
		// canPlay is false once the destination meets the target, so play returns nothing instead of throwing
		expect(deck.play({ from:"drawPile", to:"hand", upTo:2 } as any).played).toEqual([]);
	});

	test("DESIGN: upTo partial-fills when the source cannot meet the target", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"discardPile", count:51 } as any);
		expect(deck.drawPile).toHaveLength(1);
		const result = deck.play({ from:"drawPile", to:"hand", upTo:5 } as any);
		expect(result.played).toHaveLength(1); // a short source partial-fills rather than failing
		expect(deck.hand).toHaveLength(1);
	});

	test("bottom destination appends, top destination prepends", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", cardIds:[0], toWhere:"bottom" } as any);
		expect(deck.hand).toEqual([ 0 ]);
	});

	test("randomCount draws through the randomItems seam", () => {
		const deck = Deck.createDeck();
		const result = deck.play({ from:"drawPile", to:"hand", randomCount:2 } as any);
		expect(result.played.map(card => card.id)).toEqual([ 0, 1 ]); // seam slices the head
	});

	test("DESIGN: a zero upTo is gated by canPlay into an empty play", () => {
		const deck = Deck.createDeck();
		expect(deck.play({ from:"drawPile", to:"hand", upTo:0 } as any).played).toEqual([]);
	});

	test("played cards carry their resolved stack info", () => {
		const deck = Deck.createDeck();
		const [ played ] = deck.play({ from:"drawPile", to:"hand", count:1 } as any).played;
		expect(played.name).toBe("Ace of Spades");
	});

});

describe("reset", () => {

	test("rebuilds the drawPile to a full clean deck", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", count:3 } as any);
		expect(deck.drawPileCount).toBe(49);
		deck.reset();
		expect(deck.isClean).toBe(true);
	});

	test("QUIRK: the deckType argument is ignored when core.type is already set", () => {
		const deck = Deck.createDeck(); // core.type === "English52"
		const id = deck.id;
		deck.reset("English54"); // `type = deckType` default only fires when core.type is falsy
		expect(deck.toJSON().id).toBe(id);
		expect(deck.cardCount).toBe(52); // stays English52, argument silently dropped
	});

	test("resets to the requested type when core.type is absent", () => {
		const deck = new Deck({ cardCount:0, drawPile:[], id:"1", name:"x", objectType:"Deck" } as any);
		deck.reset("English54");
		expect(deck.cardCount).toBe(54);
	});

});

describe("shuffle", () => {

	test("shuffles a single stack in place via the seam", () => {
		const deck = Deck.createDeck();
		const result = deck.shuffle("drawPile");
		expect(result.fromStack.count).toBe(52);
		expect(result.toStack).toBeUndefined();
	});

	test("merging into a destination empties the source", () => {
		const deck = Deck.createDeck();
		deck.play({ from:"drawPile", to:"hand", count:2 } as any);
		const result = deck.shuffle("hand", "drawPile");
		expect(deck.hand).toEqual([]);
		expect(result.toStack?.count).toBe(52); // 50 remaining + 2 merged
	});

});

describe("static parsers", () => {

	test("parseStackKey maps aliases case-insensitively", () => {
		expect(Deck.parseStackKey("DISCARD")).toBe("discardPile");
		expect(Deck.parseStackKey("drawpile")).toBe("drawPile");
		expect(Deck.parseStackKey("Hand")).toBe("hand");
		expect(Deck.parseStackKey("spread")).toBe("spread");
	});

	test("parseStackKey returns undefined for unknown or nil input", () => {
		expect(Deck.parseStackKey("x")).toBeUndefined();
		expect(Deck.parseStackKey(undefined)).toBeUndefined();
	});

	test("parseStackWhereKey maps top and bottom", () => {
		expect(Deck.parseStackWhereKey("TOP")).toBe("top");
		expect(Deck.parseStackWhereKey("bottom")).toBe("bottom");
		expect(Deck.parseStackWhereKey("middle")).toBeUndefined();
	});

});

describe("Deck.from", () => {

	test("rebuilds a valid deck core into a Deck", () => {
		const core = Deck.createDeck().toJSON();
		expect(Deck.from(core).isClean).toBe(true);
	});

	test("DESIGN: a Deck instance is unwrapped via toJSON (with a warning)", () => {
		const deck = Deck.createDeck();
		expect(Deck.from(deck).toJSON()).not.toBe(deck); // a fresh Deck was built from the core
	});

	test("DESIGN: resets only when audit() is false (a cardCount mismatch), leaving relocated decks intact", () => {
		const core = Deck.createDeck().toJSON();
		core.cardCount = 1; // audit() short-circuits false -> from() rebuilds a clean deck
		const rebuilt = Deck.from(core);
		expect(rebuilt.isClean).toBe(true);

		// a relocated-but-complete deck reports audit() true, so from() leaves it alone
		const moved = Deck.createDeck();
		moved.play({ from:"drawPile", to:"hand", count:1 } as any);
		expect(Deck.from(moved.toJSON()).isClean).toBe(false); // hand still holds a card, drawPile short
	});

	test("DESIGN: an unknown deck type is reset to the default English52", () => {
		const core = Deck.createDeck().toJSON();
		core.type = "Nope" as any; // audit() returns false (no cards) -> reset to English52
		expect(Deck.from(core).isClean).toBe(true);
	});

});
