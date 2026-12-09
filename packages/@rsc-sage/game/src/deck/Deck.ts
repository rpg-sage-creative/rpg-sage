import type { CardBase, DeckCore, DeckType } from "@rsc-sage/data";
import { resolveId } from "@rsc-utils/class-utils";
import { generateSnowflake, type Snowflake } from "@rsc-utils/id-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { randomItems, shuffle } from "@rsc-utils/random-utils";
import { capitalize } from "@rsc-utils/string-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { getCards } from "./decks/getCards.js";

/*
	A pile represents a stack of cards.
	A pile is a number array that contains the cardIds of the cards in the pile.
	Regardless of it being "face up" or "face down" we are going to treat index 0 as the top card.
	"unshift" represents placing a card on top of the pile.
	"shift" represents drawing a card from the top of the pile.
	"push" represents placing a card on the bottom of the pile.
	"pop" represents taking a card from the bottom of the pile.

	Considerations:
	- use a negative cardId to represent the card is opposite face of the intended pile (ie. face up in a face down pile)
	- use decimal to represent "tapped" cards, .0 as normal orientation, .25 as 90 degrees, .50 as 180 degrees, and .75 as 270 (-90) degrees
*/

export type StackKey = "discardPile" | "drawPile" | "hand" | "spread";
export type StackWhereKey = "top" | "bottom";

export type DeckStack = { key:StackKey; name:Capitalize<StackKey>; cards:StackCard[]; count:number; };
export type StackCard = CardBase & { stackKey:StackKey; ordinal:number; label:string; };

export type DeckPlayArgs<From extends StackKey = StackKey, To extends StackKey = StackKey, FromWhere extends StackWhereKey = StackWhereKey, ToWhere extends StackWhereKey = StackWhereKey> =
	{ from:From; to:To; fromWhere:FromWhere; toWhere:ToWhere; indexes:number[]; cardIds?:never; randomCount?:never; count?:never; upTo?:never; }
	| { from:From; to:To; fromWhere:FromWhere; toWhere:ToWhere; indexes?:never; cardIds:number[]; randomCount?:never; count?:never; upTo?:never; }
	| { from:From; to:To; fromWhere:FromWhere; toWhere:ToWhere; indexes?:never; cardIds?:never; randomCount:number; count?:never; upTo?:never; }
	| { from:From; to:To; fromWhere:FromWhere; toWhere:ToWhere; indexes?:never; cardIds?:never; randomCount?:never; count?:number; upTo?:never; }
	| { from:From; to:To; fromWhere:FromWhere; toWhere:ToWhere; indexes?:never; cardIds?:never; randomCount?:never; count?:never; upTo?:number; };

export type DeckPlayResults = {
	/** the stack the cards were moved from */
	fromStack: DeckStack;
	/** the stack the cards were moved to */
	toStack: DeckStack;
	/** the cards played */
	played: CardBase[];
	/** were they played from the top or bottom of the stack? */
	fromWhere: StackWhereKey;
	/** were they played to the top or bottom of the stack? */
	toWhere: StackWhereKey;
};

export type DeckDrawArgs = { count:number; upTo?:never; } | { count?:never; upTo:number; };

const stackKeys = ["discardPile", "drawPile", "hand", "spread"] as const;

/** lazily built per-deckType card lookup so resolution is O(1) instead of a linear scan */
const cardLookups = new Map<DeckType, Map<string|number, CardBase>>();

function getCardLookup(deckType: DeckType): Map<string|number, CardBase> {
	let lookup = cardLookups.get(deckType);
	if (!lookup) {
		// first-wins insertion across id, name, and code replicates Array.find's deck-order semantics
		lookup = new Map();
		for (const card of getCards(deckType)) {
			if (!lookup.has(card.id)) lookup.set(card.id, card);
			if (!lookup.has(card.name)) lookup.set(card.name, card);
			if (!lookup.has(card.code)) lookup.set(card.code, card);
		}
		cardLookups.set(deckType, lookup);
	}
	return lookup;
}

/** becuase we use ordinals to select cards in hand/spread we need to reverse their slice args @todo decide if this is the right choice or not */
function getSliceArgs(count: number, where: StackWhereKey): { start:number; end:number|undefined } {
	return where === "top"
		? { start:0, end:count }
		: { start:-1 * count, end:undefined };
}

export class Deck {
	public constructor(protected core: DeckCore) { }

	public get cardCount(): number { return this.core.cardCount; }

	public get discardPile(): number[] { return this.core.discardPile ??= []; }
	public get discardPileCount(): number { return this.discardPile.length; }

	public get drawPile(): number[] { return this.core.drawPile ??= []; }
	public get drawPileCount(): number { return this.drawPile.length; }

	public get hand(): number[] { return this.core.hand ??= []; }
	public get handCards(): StackCard[] { return this.getStack("hand").cards; }
	public get handCardsCount(): number { return this.hand.length; }

	public get id(): Snowflake { return this.core.id; }

	public get isClean(): boolean { return this.drawPile.length === this.cardCount && this.drawPile.every(((value, index) => value === index)); }

	public get messageId(): Snowflake | undefined { return this.core.messageId; }
	public set messageId(messageId: Snowflake | undefined) { this.core.messageId = messageId; }

	public get spread(): number[] { return this.core.spread ??= []; }
	public get spreadCards(): StackCard[] { return this.getStack("spread").cards; }
	public get spreadCardsCount(): number { return this.spread.length; }

	/** Returns true if the deck contains a complete set of cards for the given deck type. */
	public audit(): boolean {
		// get a fresh deck for comparison
		const cleanCards = getCards(this.core.type);

		// no cards is bad ... incorrect deck size is bad
		if (!cleanCards.length || this.core.cardCount !== cleanCards.length) return false;

		// get ids for this deck across all piles
		const thisDeckIds = this.discardPile.concat(this.drawPile, this.hand, this.spread);

		// the raw total catches duplicates and losses that a set alone would miss
		if (thisDeckIds.length !== cleanCards.length) return false;

		const idSet = new Set(thisDeckIds);
		return cleanCards.every(({ id }) => idSet.has(id));
	}

	public canPlay<From extends StackKey = StackKey, To extends StackKey = StackKey>(args: DeckPlayArgs<From, To>): boolean {
		const fromStack = this[args.from];
		const toStack = this[args.to];

		if (!fromStack || !toStack || fromStack === toStack) {
			throw new RangeError("Invalid DeckPlayArgs");
		}

		if (args.cardIds) {
			return args.cardIds.every(cardId => fromStack.includes(cardId));

		}else if (args.indexes) {
			return args.indexes.every(index => index >= 0 && index < fromStack.length);

		}else if ("randomCount" in args) {
			const randomCount = args.randomCount ?? 0;
			return randomCount > 0 && fromStack.length >= randomCount;

		}else if ("upTo" in args) {
			const upTo = args.upTo ?? 0;
			return upTo > 0 && toStack.length < upTo && fromStack.length > 0;

		}else if ("count" in args) {
			const count = args.count ?? 0;
			return count > 0 && fromStack.length >= count;

		}else {
			throw new RangeError("Invalid DeckPlayArgs");
		}
	}

	/**
	 * Gets a card's info based on card name, code, or id.
	 * If `stackKey` is given, the card is only returned if it is in the corresponding stack.
	 */
	public findCard(cardValue: string | number, stackKey?: StackKey): StackCard | undefined {
		const cardBase = Deck.findCard(this.core.type, cardValue);
		if (!cardBase) return undefined;

		const findInStack = (key: StackKey) => {
			const stack = this[key];
			const stackIndex = stack.indexOf(cardBase.id);
			if (stackIndex > -1) {
				return { stackKey:key, ordinal:stackIndex+1, label:cardBase.emoji ?? cardBase.code.toUpperCase(), ...cardBase };
			}
			return undefined;
		};

		if (stackKey) return findInStack(stackKey);

		for (const key of stackKeys) {
			const stackCard = findInStack(key);
			if (stackCard) return stackCard;
		}

		return undefined;
	}

	public getStack(key: StackKey): DeckStack {
		const { type } = this.core;
		const cardIds = this[key];
		const cards = cardIds.map((cardId, index) => {
			const card = Deck.findCard(type, cardId)!;
			return { stackKey:key, ordinal:index+1, label:card.emoji??card.code, ...card };
		});
		const count = cards.length;
		return { key, name:capitalize(key), cards, count };
	}

	/** @returns played cards */
	public play<From extends StackKey = StackKey, To extends StackKey = StackKey>(args: DeckPlayArgs<From, To>): DeckPlayResults {
		const { fromWhere = "top", toWhere = "top" } = args;

		if (!this.canPlay(args)) {
			return {
				fromStack: this.getStack(args.from),
				toStack: this.getStack(args.to),
				played:[] as CardBase[],
				fromWhere,
				toWhere
			};
		}

		const fromCards = this[args.from];
		const toCards = this[args.to];

		const cardIds: number[] = [];
		if (args.cardIds) {
			cardIds.push(...args.cardIds);

		}else if (args.indexes) {
			cardIds.push(...args.indexes.map(index => fromCards[index]!));

		} else if (args.randomCount) {
			cardIds.push(...randomItems(fromCards, args.randomCount));

		}else if (args.upTo) {
			const countToPlay = args.upTo - toCards.length;
			if (countToPlay > 0) {
				const { start, end } = getSliceArgs(countToPlay, fromWhere);
				cardIds.push(...fromCards.slice(start, end));
			}

		}else if (args.count) {
			if (args.count > 0) {
				const { start, end } = getSliceArgs(args.count, fromWhere);
				cardIds.push(...fromCards.slice(start, end));
			}

		}
		if (!cardIds.length) throw new RangeError(`Invalid DeckPlayArgs`);

		const fn = toWhere === "top" ? "unshift" : "push";

		const played = cardIds.map(cardId => {
			// remove from
			fromCards.splice(fromCards.indexOf(cardId), 1);

			// add to; push reprents the top; unshift represents the bottom
			toCards[fn](cardId);

			return this.findCard(cardId)!;
		});

		return {
			fromStack: this.getStack(args.from),
			toStack: this.getStack(args.to),
			played,
			fromWhere,
			toWhere
		};
	}

	public reset(deckType: DeckType = "English52") {
		const { id, objectType, type = deckType } = this.core;
		const drawPile = getCards(type).map(resolveId);
		this.core = {
			cardCount: drawPile.length,
			drawPile,
			id,
			name: type,
			objectType,
			type,
		};
	}

	public shuffle(from: StackKey, to?: StackKey): { fromStack:DeckStack; toStack:DeckStack|undefined } {
		const { core } = this;
		if (to) {
			core[to] = shuffle((core[from] ?? []).concat(core[to] ?? []));
			core[from] = [];

		}else {
			core[from] = shuffle(core[from] ?? []);
		}
		return { fromStack:this.getStack(from), toStack:to?this.getStack(to):undefined };
	}

	public toJSON(): DeckCore { return this.core; }

	/** Gets a card's info based on deckType and card name or id (index in "new deck order"). */
	public static findCard(deckType: DeckType, card: string | number): CardBase | undefined {
		return getCardLookup(deckType).get(card);
	}

	public static createDeck(type: DeckType = "English52"): Deck {
		const cards = getCards(type);
		const drawPile = cards.map(resolveId);
		const core: DeckCore = {
			cardCount: cards.length,
			drawPile,
			id: generateSnowflake(),
			name: type,
			objectType: "Deck",
			type,
		};
		return new Deck(core);
	}

	public static parseStackKey(value?: Optional<string>): StackKey | undefined {
		if (value) {
			const lower = value.toLowerCase();
			if (lower === "discard" || lower === "discardpile") return "discardPile";
			if (lower === "draw" || lower === "drawpile") return "drawPile";
			if (lower === "hand") return "hand";
			if (lower === "spread") return "spread";
		}
		return undefined;
	}

	public static parseStackWhereKey(value?: Optional<string>): StackWhereKey | undefined {
		switch(value?.toLowerCase()) {
			case "top": return "top";
			case "bottom": return "bottom";
			default: return undefined;
		}
	}

	public static from(core: DeckCore | Deck): Deck {
		if ("toJSON" in core) {
			Logger.package("@rsc-sage/game").warn(`Deck.from(Deck): should have been a DeckCore!`);
			core = core.toJSON();
		}

		const deck = new Deck(core);
		if (!deck.audit()) {
			Logger.package("@rsc-sage/game").warn(`Resetting Invalid Deck!`);
			deck.reset();
		}

		return deck;
	}
}
