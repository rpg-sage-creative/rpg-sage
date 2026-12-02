/** A group of regular expressions used for Tokenizer.tokenize() */
export type TokenParsers = Record<string, RegExp>;

/** A token returned from Tokenizer.tokenize() */
export type TokenData<Key extends string = string, Group extends string = string> = {
	/** the TokenParsers key of the RegExp that matched */
	key: Key;
	/** string[] match groups captured by the RegExp */
	matches: string[];
	/** Record<Group, string | undefined> match groups captured by the RegExp */
	groups: Record<Group, string>;
	/** the substring that matched the RegExp */
	token: string;
};


/**
* (based on Tiny tokenizer)
*
* - Accepts a subject string and an object of regular expressions for parsing
* - Returns an array of token objects
*
 * tokenize('this is text.', { word:/\w+/, whitespace:/\s+/, punctuation:/[^\w\s]/ }, 'invalid');
 * result => [{ token:"this", key:"word" }, { token:" ", key:"whitespace" }, { token:"is", key:"word" }, ... ]
 *
 * A zero-length match emits its (empty) token and consumes one character into the next default token, so progress is always guaranteed.
 *
 * A global or sticky parser regexp throws a TypeError, since tokenize re-scans the remaining input and cannot maintain lastIndex state.
 *
 * @todo long term; improved tokenization with nested processing
 */
export function tokenize(input: string, parsers: TokenParsers, defaultKey = "unknown"): TokenData[] {
	for (const key in parsers) {
		const regexp = parsers[key];
		if (regexp?.global || regexp?.sticky) {
			throw new TypeError(`tokenize does not support global or sticky regexps: ${key}`);
		}
	}
	const tokens: TokenData[] = [];
	let matchIndex: number,
		token: TokenData | undefined;
	// characters consumed to guarantee progress past zero-length matches; flushed with the next default token
	let pending = "";
	while (input) {
		token = undefined;
		matchIndex = input.length;
		for (const key in parsers) {
			const regExpMatchArray = parsers[key]?.exec(input);
			// try to choose the best match if there are several
			// where "best" is the closest to the current starting point
			if (regExpMatchArray?.index !== undefined && regExpMatchArray.index < matchIndex) {
				token = {
					groups: { ...regExpMatchArray.groups },
					key,
					matches: regExpMatchArray.slice(1),
					token: regExpMatchArray[0]
				};
				matchIndex = regExpMatchArray.index;
			}
		}
		if (matchIndex || pending) {
			// there is text between last token and currently
			// matched token - push that out as default or "unknown"
			tokens.push({
				groups: {},
				key: defaultKey,
				matches: [],
				token: pending + input.slice(0, matchIndex)
			});
			pending = "";
		}
		if (token) {
			// push current token onto sequence
			tokens.push(token);
		}
		const consumed = matchIndex + (token?.token.length ?? 0);
		if (!consumed) {
			// a zero-length match at the current position would not advance input; consume one character to guarantee progress
			pending += input.slice(0, 1);
			input = input.slice(1);
		}
		else {
			input = input.slice(consumed);
		}
	}
	if (pending) {
		tokens.push({
			groups: {},
			key: defaultKey,
			matches: [],
			token: pending
		});
	}
	return tokens;
}
