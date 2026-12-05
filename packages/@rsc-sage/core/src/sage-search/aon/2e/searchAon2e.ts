import { sortPrimitive, type SortResult } from "@rsc-utils/collection-utils";
import { StringMatcher } from "@rsc-utils/string-utils";
import { getJson } from "@rsc-utils/https-utils";
import { oneToUS } from "@rsc-utils/language-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { cleanWhitespace } from "@rsc-utils/whitespace-string-utils";
import { GameSearchInfo } from "../../GameSearchInfo.js";
import type { ParsedSearchInfo } from "../../common.js";
import { Aon2eSearchResults } from "./Aon2eSearchResults.js";
import { getAon2eSearchUrl } from "./getAon2eSearchUrl.js";
import type { Aon2eGameSystemCode, Aon2eSearchPostData, Aon2eSearchResponseData, AonScore } from "./types.js";

export async function searchAon2e(gameSystem: Aon2eGameSystemCode, parsedSearchInfo: ParsedSearchInfo, nameOnly: boolean): Promise<Aon2eSearchResults> {
	const searchInfo = new GameSearchInfo(gameSystem, parsedSearchInfo.searchText, nameOnly ? "" : "g");

	const postDataShould = buildPostData(searchInfo.terms.map(term => oneToUS(term.term)), "should");
	const responseShould = await getJson<Aon2eSearchResponseData>(getAon2eSearchUrl(gameSystem), { postData:postDataShould }).catch(e => Logger.package("@rsc-sage/core").error(e)! || null);
	// writeFileSync(`${getDataRoot(`cache/json`, true)}/pf2e.aon.search.json`, responseShould, true, true);
	const searchResults = new Aon2eSearchResults(searchInfo, responseShould);
	/** @todo run a "must" search before running a "should" search and splice the results with "must" results at the top */

	//#region type shuffle

	const types = ensurePlusMinusTypes(parsedSearchInfo.plusTypes, parsedSearchInfo.minusTypes);
	const rarities = { plus:parsedSearchInfo.plusRarities, minus:parsedSearchInfo.minusRarities };
	searchResults.scores.sort((a: AonScore, b: AonScore) => sortResults(a, b, types, rarities));

	//#endregion

	// #region perfect match resort

	const stringMatcher = StringMatcher.from(searchInfo.searchText);
	const nameMatches = searchResults.scores.filter(score => score.searchable.matches(stringMatcher));
	if (nameMatches.length) {
		searchResults.scores = nameMatches.concat(searchResults.scores.filter(score => !nameMatches.includes(score)));
	}

	// #endregion

	return searchResults;
}

function cleanSpaces(terms: string | string[]): string {
	return cleanWhitespace((Array.isArray(terms) ? terms.join(" ") : terms));
}

function buildPostData(terms: string[], shouldMust: "should" | "must"): Aon2eSearchPostData {
	const postData: Aon2eSearchPostData = {
		query: {
			bool: {
				should: [
					{ match_phrase_prefix: { name: { query:cleanSpaces(terms) } } },
					{ bool: { } }
				],
				minimum_should_match: 1
			}
		},
		// because we are not showing both legacy and remaster, we need to ensure we have at least 10 items to show
		size: 20,
		sort: ["_score","_doc"]
	};
	postData.query.bool.should[1].bool[shouldMust] = terms.map(term => {
		return {
			multi_match: {
				query: cleanSpaces(term),
				type: "best_fields",
				fields: ["name","text^0.1","trait_raw","type"],
				fuzziness:"auto"
			}
		};
	});
	/*
	// If we decide to filter/exclude types at the search engine ...
	// if (plusTypes) {
	// 	postData.query.bool.filter = [ { terms: { type:plusTypes } } ];
	// }
	// if (minusTypes) {
	// 	postData.query.bool.must_not = [ { terms: { type:minusTypes } } ];
	// }
	*/
	return postData;
}

//#region SearchResults sorting

type TPlusMinus = { plus:string[]; minus:string[]; };

// const defaultPlusTypes = [] as string[];
const defaultMinusTypes = ["item", "source", "rules", "creature"];

function ensurePlusMinusTypes(plus: string[], minus: string[]): TPlusMinus {
	// start with user plus list
	// plus = plus
		// add default plus list (excluding those in user plus/minus lists)
		// .concat(defaultPlusTypes.filter(type => !plus.includes(type) && !minus.includes(type)));

	// start with default list
	minus = defaultMinusTypes
		// remove any in the minus list to ...
		.filter(type => !minus.includes(type))
		// put the minus list lower in the rankings
		.concat(minus)
		// remove the plus list
		.filter(type => !plus.includes(type));

	return { plus, minus };
}

function sort(aValue: string, bValue: string, plusMinus: TPlusMinus, plus: boolean): SortResult {
	const sorter = sortPrimitive,
		array = plusMinus[plus ? "plus" : "minus"],
		aIndex = array.indexOf(aValue),
		bIndex = array.indexOf(bValue);
	// if neither item is on a plus/minus list then we need to return 0 to continue the proper sort chain
	if (aIndex < 0 && bIndex < 0) {
		return 0;
	}
	return plus
		? sorter(bIndex, aIndex)
		: sorter(aIndex, bIndex);
}

// function sortResults(a: TScore, b: TScore, types: TPlusMinus, rarities: TPlusMinus): TSortResult {
function sortResults(a: AonScore, b: AonScore, types: TPlusMinus, _: TPlusMinus): SortResult {
	return sort(a.searchable.objectTypeLower, b.searchable.objectTypeLower, types, true)
		// || sort(a.searchable.rarityLower, b.searchable.rarityLower, rarities, true)
		// || sort(a.searchable.rarityLower, b.searchable.rarityLower, rarities, false)
		|| sort(a.searchable.objectTypeLower, b.searchable.objectTypeLower, types, false)
		|| sortPrimitive(b.totalHits, a.totalHits)
		|| sortPrimitive(a.searchable.name, b.searchable.name);
}

//#endregion
