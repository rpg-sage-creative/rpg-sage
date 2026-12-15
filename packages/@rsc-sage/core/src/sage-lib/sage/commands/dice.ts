import { DiceCriticalMethodType, DiceOutputType, DicePostType, DiceSecretMethodType, type GameSystemType, type MacroBase } from "@rsc-sage/data";
import { isWrapped, redactContent, unwrap, wrap } from "@rsc-utils/string-utils";
import type { Optional } from "@rsc-utils/type-utils";
import type { SupportedMessagesChannel, SupportedTarget } from "@rsc-chat/discord-utils";
import { BasicBracketsRegExpG, createBasicBracketsRegExpG, doStatMath, isMath, isRandomItem, processDiceMacroCall, type DiceMacroBase } from "@rsc-sage/game";
import { Logger } from "@rsc-utils/logger-utils";
import { MaxDiceCount, MaxDieSides } from "@rsc-utils/random-utils";
import type { TDiceOutput } from "../../../sage-dice/common.js";
import { DiscordDice } from "../../../sage-dice/dice/discord/index.js";
import { registerMessageListener } from "../../discord/handlers.js";
import type { TCommandAndArgsAndData } from "../../discord/index.js";
import type { SageCommand } from "../model/SageCommand.js";
import { logPostCurrency } from "./admin/PostCurrency.js";
import { registerDiceTest } from "./dice/diceTest.js";
import { fetchTableFromUrl } from "./dice/fetchTableFromUrl.js";
import { formatDiceOutput } from "./dice/formatDiceOutput.js";
import { parseTable } from "./dice/parseTable.js";
import { rollMath } from "./dice/rollMath.js";
import { rollRandomItem } from "./dice/rollRandomItem.js";
import { rollTable } from "./dice/rollTable.js";
import { sendDiceToMultiple } from "./dice/sendDiceToMultiple.js";
import { sendDiceToSingle } from "./dice/sendDiceToSingle.js";
import { StatMacroProcessor } from "./dice/stats/StatMacroProcessor.js";

type TGmChannel = Optional<SupportedTarget>;

type BaseParseOptions = {
	processor: StatMacroProcessor;
	sageCommand: SageCommand;
};

export type TDiceMatch = {
	match: string;
	index: number;
	inline: boolean;
	output: TDiceOutput[];
};

//#region unified bracket command tests

//#region parse and map

type DiscordDiceOverrides = {
	gameSystemType?: GameSystemType;
	diceOutputType?: DiceOutputType;
	diceCritMethodType?: DiceCriticalMethodType;
	diceSecretMethodType?: DiceSecretMethodType;
};
type ParseDiscordDiceOptions = BaseParseOptions & {
	overrides?: DiscordDiceOverrides;
};
async function parseDiscordDice(diceString: string, options: ParseDiscordDiceOptions): Promise<DiscordDice | null> {
	if (!diceString) {
		return null;
	}

	const { overrides, processor, sageCommand } = options;

	if (!processor.isEmpty) {
		diceString = processor.processStatBlocks(diceString);
	}

	// final math pass
	diceString = doStatMath(diceString);

	return DiscordDice.parse({
		diceString: diceString,
		defaultGameType: overrides?.gameSystemType ?? sageCommand.gameSystemType,
		defaultDiceOutputType: overrides?.diceOutputType ?? sageCommand.diceOutputType,
		defaultCritMethodType: overrides?.diceCritMethodType ?? sageCommand.diceCritMethodType,
		defaultDiceSecretMethodType: overrides?.diceSecretMethodType ?? sageCommand.diceSecretMethodType
	});
}

/** Returns macros from each tier, with the lowest index having the highest priority. */
function getTieredMacros(sageCommand: SageCommand): DiceMacroBase[][] {
	const stack: DiceMacroBase[][] = [];
	const push = (macros?: MacroBase[]) => {
		const diceMacros = macros?.filter(macro => macro.dice);
		if (diceMacros?.length) stack.push(diceMacros as DiceMacroBase[]);
	};
	push(sageCommand.playerCharacter?.macros);
	push(sageCommand.sageUser.macros);
	push(sageCommand.game?.macros);
	push(sageCommand.server?.macros);
	push(sageCommand.bot?.macros);
	return stack;
}

type ParseDiscordMacroOptions = BaseParseOptions & {
	macroStack?: string[];
};
async function parseDiscordMacro(macroString: string, options: ParseDiscordMacroOptions): Promise<TDiceOutput[] | null> {
	const { macroStack = [], processor, sageCommand } = options;

	// get tiered macros
	const tieredMacros = getTieredMacros(sageCommand);

	// if we have more macros, unshift them to give them first priority
	if (processor.hasMacros) {
		tieredMacros.unshift(processor.macros);
	}

	// find the macro
	const macroAndOutput = processDiceMacroCall(macroString, tieredMacros);
	if (macroAndOutput) {
		const { macro, output } = macroAndOutput;
		if (macroStack.includes(macro.name) && !isRandomItem(macroString)) {
			Logger.package("@rsc-sage/core").error({ macroString, macroStack },`parseDiscordMacro(): Macro Recursion`);
			const parsedDice = await parseDiscordDice(`[0d0 Recursion!]`, { processor, sageCommand });
			return parsedDice?.roll().toStrings() ?? [];
		}

		const diceToParse = output.match(BasicBracketsRegExpG) ?? [];

		const outputs: TDiceOutput[] = [];
		for (const dice of diceToParse) {
			if (!isRandomItem(dice)) {
				const diceMacroOutputs = await parseDiscordMacro(dice, { sageCommand, processor, macroStack:macroStack.concat([macro.name]) });
				if (diceMacroOutputs?.length) {
					outputs.push(...diceMacroOutputs);
					continue;
				}
			}
			const matchOutputs = await parseMatch(dice, { sageCommand, processor, overrides:{ diceOutputType: DiceOutputType.XXL } });
			if (matchOutputs?.length) {
				outputs.push(...matchOutputs);
			}
		}
		return outputs;
	}
	return null;
}

type ParseMatchOptions = BaseParseOptions & {
	overrides?: DiscordDiceOverrides;
	tableIterations?: number;
};

/**
 * Tests the given match to see see what sort of bracket command it is.
 * The given match value is not required to have brackets, but might have 2: "[[]]".
 * The match is tested in the following order:
 * - If the value is a url, we try to fetch a table from the url to roll on and return the results.
 * - If the value is a table, we roll on the table and return the results.
 * - If the value is dice, then dice are rolled and returned.
 * - If the value is math, then the math is calculated and returned.
 * - If teh value is random item selection, then the items are selected and returned.
 * - Otherwise, an empty array is returned.
 */
async function parseMatch(match: string, options: ParseMatchOptions): Promise<TDiceOutput[]> {
	const { processor, sageCommand, tableIterations = 0 } = options;
	const noBraces = unwrap(match, "[]");
	const singleBraces = `[${noBraces}]`;

	const table = await fetchTableFromUrl(match) ?? parseTable(match);
	if (table) {
		const tableResults = await rollTable(sageCommand, noBraces, table, { times:table.times, size:table.size });
		const childDice = tableResults[0]?.children?.map(child => wrap(unwrap(child, "[]"), "[]").match(BasicBracketsRegExpG) ?? []).flat() ?? [];
		// debug({tableResults,tableResultsDice})
		for (const diceToParse of childDice) {
			const childMatches = await parseMatch(diceToParse, { processor, sageCommand, tableIterations:tableIterations + 1 });
			tableResults.push(...childMatches.flat());
		}
		return tableResults;
	}

	const dice = await parseDiscordDice(singleBraces, { processor, sageCommand });
	if (dice) {
		// debug("dice", match);
		const diceSort = sageCommand.diceSortType === 2 ? "noSort" : sageCommand.diceSortType === 1 ? "sort" : undefined; // NOSONAR
		return dice.roll().toStrings(sageCommand.diceOutputType, diceSort);
	}

	if (isMath(match)) {
		// verbose("math", match);
		return rollMath(sageCommand, noBraces);
	}

	if (isRandomItem(match)) {
		// verbose("simple", match);
		return rollRandomItem(sageCommand, match);
	}

	return [];
}

type ParseDiceMatchesOptions = {
	processor?: StatMacroProcessor;
	sageCommand: SageCommand;
};
export async function parseDiceMatches(content: string, { processor, sageCommand }: ParseDiceMatchesOptions): Promise<TDiceMatch[]> {
	/** @todo there was a check in parseDiscordMacro; we should never get here from a reaction ... do we need to find out why this check exists? */
	if (sageCommand.isSageReaction()) return [];

	const diceMatches: TDiceMatch[] = [];

	let parseOptions: BaseParseOptions;

	const redacted = redactContent(content, { complete:true });

	const regex = createBasicBracketsRegExpG();
	let execArray: RegExpExecArray | null;
	while (execArray = regex.exec(redacted)) {
		// we only need to ensure the processor and options *IF* we have something to parse
		processor ??= await StatMacroProcessor.withMacros(sageCommand);
		parseOptions ??= { processor, sageCommand };

		const match = execArray[0];
		const index = execArray.index;
		const inline = isWrapped(match, "[[]]");
		const sliced = content.slice(index, index + match.length);
		const output = await parseDiscordMacro(sliced, parseOptions)
			?? await parseMatch(sliced, parseOptions);
		if (output.length) {
			diceMatches.push({ match, index, inline, output });
		}
	}
	return diceMatches;
}

//#endregion

//#region listener / handler

async function hasUnifiedDiceCommand(sageCommand: SageCommand): Promise<TCommandAndArgsAndData<TDiceOutput[]> | undefined> {
	if (!sageCommand.isSageMessage()) {
		return undefined;
	}
	if (!sageCommand.allowDice) {
		return undefined;
	}
	if (sageCommand.game && !(sageCommand.canAdminGame || sageCommand.isPlayer)) {
		return undefined;
	}

	const matches = await parseDiceMatches(sageCommand.slicedContent, { sageCommand });
	if (matches.length > 0) {
		const output = matches.map(m => m.output).flat();
		return { command: "unified-dice", data: output };
	}
	return undefined;
}

type TSendDiceResults = {
	allSecret: boolean;
	count: number;
	countPublic: number;
	countSecret: number;
	hasGmChannel: boolean;
	hasInvalid: boolean;
	hasSecret: boolean;
};
export async function sendDice(sageCommand: SageCommand, outputs: TDiceOutput[], ignoreInvalid?: boolean): Promise<TSendDiceResults> {
	const count = outputs.length,
		countSecret = outputs.filter(diceRollString => diceRollString.hasSecret).length,
		countPublic = count - countSecret,
		hasInvalid = outputs.some(out => out.hasInvalid),
		hasSecret = countSecret > 0,
		allSecret = countSecret === count,
		targetChannel = await ensureTargetChannel(sageCommand),
		gmTargetChannel = await ensureGmTargetChannel(sageCommand, hasSecret),
		hasGmChannel = !!gmTargetChannel,
		formattedOutputs = outputs.map(diceRoll => formatDiceOutput(sageCommand, diceRoll, !gmTargetChannel));
	if (outputs.some(out => out.hasInvalid) && !ignoreInvalid) {
		const invalidHelpText = sageCommand.getLocalizer()("DICE_LIMITS_X_X_S", MaxDiceCount, MaxDieSides, sageCommand.server?.getPrefixOrDefault() ?? "sage");
		formattedOutputs.push({ hasSecret:false, notificationContent:"", postContent:invalidHelpText });
	}
	if (sageCommand.dicePostType === DicePostType.MultipleEmbeds || sageCommand.dicePostType === DicePostType.MultiplePosts) {
		await sendDiceToMultiple(sageCommand, formattedOutputs, targetChannel, gmTargetChannel);
	}else {
		await sendDiceToSingle(sageCommand, formattedOutputs, targetChannel, gmTargetChannel);
	}
	if (count) {
		await logPostCurrency(sageCommand, "dice");
	}
	return { allSecret, count, countPublic, countSecret, hasGmChannel, hasInvalid, hasSecret };
}

//#endregion

//#endregion

//#region dice

//#region Channels

async function ensureTargetChannel(sageCommand: SageCommand): Promise<SupportedMessagesChannel> {
	const channel = await sageCommand.sageCache.fetchChannel(sageCommand.channel?.sendDiceTo);
	if (channel) {
		return channel as SupportedMessagesChannel;
	}
	if (sageCommand.isSageInteraction("MESSAGE") || sageCommand.isSageInteraction("MODAL")) {
		return sageCommand.interaction.channel as SupportedMessagesChannel;
	}
	const message = await sageCommand.fetchMessage();
	return message!.channel as SupportedMessagesChannel;
}

async function ensureGmTargetChannel(sageCommand: SageCommand, hasSecret: boolean): Promise<TGmChannel> {
	if (!hasSecret || (sageCommand.diceSecretMethodType !== DiceSecretMethodType.GameMasterChannel && sageCommand.diceSecretMethodType !== DiceSecretMethodType.GameMasterDirect)) {
		return null;
	}
	if (sageCommand.diceSecretMethodType === DiceSecretMethodType.GameMasterChannel) {
		const channel = await sageCommand.game?.gmGuildChannel();
		if (channel) {
			return channel as SupportedMessagesChannel;
		}
	}
	const member = await sageCommand.game?.gmGuildMember();
	return member?.user ?? null;
}

//#endregion

//#endregion

//#region macro


//#endregion

//#region dice test



//#endregion

export function registerDice(): void {
	registerDiceTest();
	registerMessageListener(hasUnifiedDiceCommand, sendDice as any, { priorityIndex:1 });
}
