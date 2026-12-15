import { AutocompleteInteraction, ButtonInteraction, ChatInputCommandInteraction, Embed, Message, ModalSubmitInteraction, StringSelectMenuInteraction, type Guild, type Interaction, type OmitPartialGroupDMChannel, type PartialMessage, type TextChannel, type ThreadChannel, type User } from "discord.js";
import type { InvokeInteractionOptions } from "../invoke/types.js";
import type { MockSpacebarClient } from "../MockSpacebarClient.js";
import { MOCK_BOT_ID } from "../mockData/defaultMockData.js";
import { construct, generateSnowflake } from "./construct.js";
import { cloneMessage, createMockMessage, isTextBasedChannel, toApiUserData, toRawComponents, toRawEmbeds, type MockGuildMessage } from "./messages.js";

// discord-api-types enums are type-only exports in discord.js, so the raw values live here
const INTERACTION_TYPE_APPLICATION_COMMAND = 2;
const INTERACTION_TYPE_MESSAGE_COMPONENT = 3;
const INTERACTION_TYPE_APPLICATION_COMMAND_AUTOCOMPLETE = 4;
const INTERACTION_TYPE_MODAL_SUBMIT = 5;

const APPLICATION_COMMAND_TYPE_CHAT_INPUT = 1;
const COMMAND_OPTION_TYPE_STRING = 3;

const COMPONENT_TYPE_BUTTON = 2;
const COMPONENT_TYPE_STRING_SELECT = 3;

const MODAL_ACTION_ROW_TYPE = 1;
const MODAL_TEXT_INPUT_TYPE = 4;

export type CreateMockInteractionArgs = Omit<InvokeInteractionOptions, "user" | "channel" | "message"> & {
	user: User;
	channel: TextChannel | ThreadChannel;
	targetMessage?: Message;
};

/**
 * Builds a real discord.js Interaction from minimal options:
 * - `commandName` → ChatInputCommandInteraction (or AutocompleteInteraction when an option is `focused`)
 * - `customId` + `modalValues` → ModalSubmitInteraction
 * - `customId` + `values` → StringSelectMenuInteraction
 * - `customId` alone → ButtonInteraction
 * Response methods are patched so nothing touches the live API.
 */
export function createMockInteraction(client: MockSpacebarClient, args: CreateMockInteractionArgs): Interaction {
	const guild = args.channel.guild ?? null;

	const baseData: Record<string, unknown> = {
		id: generateSnowflake(),
		token: "mock-token",
		application_id: client.user?.id ?? MOCK_BOT_ID,
		version: 1,
		channel: { id: args.channel.id },
		guild_id: guild?.id ?? null,
		user: toApiUserData(args.user),
		member: guild ? memberDataFor(guild, args.user) : undefined,
		app_permissions: "0",
		entitlements: [],
		authorizing_integration_owners: {},
	};

	if (args.commandName) {
		const mappedOptions = (args.options ?? []).map(option => ({ type: COMMAND_OPTION_TYPE_STRING, ...option }));

		if (mappedOptions.some(option => option.focused)) {
			const interaction = construct<AutocompleteInteraction>(AutocompleteInteraction, [client, {
				...baseData,
				type: INTERACTION_TYPE_APPLICATION_COMMAND_AUTOCOMPLETE,
				data: {
					id: generateSnowflake(),
					name: args.commandName,
					type: APPLICATION_COMMAND_TYPE_CHAT_INPUT,
					guild_id: guild?.id ?? null,
					options: mappedOptions,
				},
			}]);
			patchAutocompleteMethods(interaction);
			return interaction;
		}

		const interaction = construct<ChatInputCommandInteraction>(ChatInputCommandInteraction, [client, {
			...baseData,
			type: INTERACTION_TYPE_APPLICATION_COMMAND,
			data: {
				name: args.commandName,
				type: APPLICATION_COMMAND_TYPE_CHAT_INPUT,
				options: mappedOptions,
			},
		}]);
		patchInteractionMethods(client, interaction);
		return interaction;
	}

	if (args.customId && args.modalValues) {
		const components = Object.entries(args.modalValues).map(([fieldCustomId, value]) => ({
			type: MODAL_ACTION_ROW_TYPE,
			components: [{ type: MODAL_TEXT_INPUT_TYPE, custom_id: fieldCustomId, value }],
		}));
		const interaction = construct<ModalSubmitInteraction>(ModalSubmitInteraction, [client, {
			...baseData,
			type: INTERACTION_TYPE_MODAL_SUBMIT,
			data: { custom_id: args.customId, components },
		}]);
		patchInteractionMethods(client, interaction);
		return interaction;
	}

	if (args.customId) {
		const isSelect = Boolean(args.values);
		if (!args.targetMessage) {
			throw new Error("Mock component interactions require a target message");
		}
		const structure = isSelect ? StringSelectMenuInteraction : ButtonInteraction;
		const interaction = construct<Interaction>(structure, [client, {
			...baseData,
			type: INTERACTION_TYPE_MESSAGE_COMPONENT,
			data: {
				component_type: isSelect ? COMPONENT_TYPE_STRING_SELECT : COMPONENT_TYPE_BUTTON,
				custom_id: args.customId,
				...(isSelect ? { values: args.values } : {}),
			},
			message: messagePayloadFor(args.targetMessage),
		}]);
		patchInteractionMethods(client, interaction);
		return interaction;
	}

	throw new Error("invoke('interactionCreate') requires a commandName or customId");
}

function memberDataFor(guild: Guild, user: User): Record<string, unknown> {
	const member = guild.members.cache.get(user.id);
	return {
		user: toApiUserData(user),
		roles: member ? [...member.roles.cache.keys()] : [],
		joined_at: new Date().toISOString(),
	};
}

function messagePayloadFor(message: Message): Record<string, unknown> {
	return {
		id: message.id,
		channel_id: message.channelId,
		guild_id: message.guildId ?? null,
		type: 0,
		content: message.content,
		author: toApiUserData(message.author),
		timestamp: new Date(message.createdTimestamp).toISOString(),
		edited_timestamp: message.editedTimestamp ? new Date(message.editedTimestamp).toISOString() : null,
		tts: false,
		mention_everyone: false,
		mentions: [],
		mention_roles: [],
		attachments: [],
		embeds: message.embeds.map(embed => embed.data),
		pinned: false,
		flags: 0,
	};
}

type MockInteractionState = {
	responseMessage?: Message;
	shownModal?: unknown;
	autocompleteChoices?: unknown[];
};

const interactionStates = new WeakMap<object, MockInteractionState>();

function stateFor(interaction: object): MockInteractionState {
	let state = interactionStates.get(interaction);
	if (!state) {
		state = {};
		interactionStates.set(interaction, state);
	}
	return state;
}

type MockInteractionResponses = {
	reply?: (options?: unknown) => Promise<unknown>;
	deferReply?: (options?: Record<string, unknown>) => Promise<unknown>;
	deferUpdate?: (options?: Record<string, unknown>) => Promise<unknown>;
	editReply?: (options?: unknown) => Promise<unknown>;
	fetchReply?: () => Promise<unknown>;
	followUp?: (options?: unknown) => Promise<unknown>;
	update?: (options?: unknown) => Promise<unknown>;
	deleteReply?: (message?: unknown) => Promise<unknown>;
	showModal?: (modal: unknown) => Promise<unknown>;
};

/** Patches the interaction response methods so they never touch the Discord REST API. */
export function patchInteractionMethods(client: MockSpacebarClient, interaction: Interaction): void {
	const state = stateFor(interaction);
	const responses = interaction as unknown as MockInteractionResponses;

	responses.reply = async (options?: unknown) => {
		assertCanRespond(interaction);
		const message = createResponseMessage(client, interaction, options);
		state.responseMessage = message;
		markReplied(interaction);
		client.emit("messageCreate", message);
		return message;
	};

	responses.deferReply = async (options?: Record<string, unknown>) => {
		assertCanRespond(interaction);
		const message = createResponseMessage(client, interaction, undefined);
		state.responseMessage = message;
		markDeferred(interaction);
		client.emit("messageCreate", message);
		return options?.fetchReply ? message : undefined;
	};

	responses.deferUpdate = async (options?: Record<string, unknown>) => {
		assertCanRespond(interaction);
		markDeferred(interaction);
		return options?.fetchReply ? originalMessageFor(interaction) : undefined;
	};

	responses.editReply = async (options?: unknown) => {
		assertHasResponded(interaction);
		const message = state.responseMessage ?? originalMessageFor(interaction);
		if (!message) {
			throw new Error("Mock interaction has no reply to edit");
		}
		const oldMessage = cloneMessage(message);
		applyPayloadToMessage(message, options);
		markReplied(interaction);
		emitMessageUpdate(client, oldMessage, message);
		return message;
	};

	responses.fetchReply = async () => {
		if (!state.responseMessage) {
			throw new Error("Mock interaction has no reply");
		}
		return state.responseMessage;
	};

	responses.followUp = async (options?: unknown) => {
		assertHasResponded(interaction);
		const message = createResponseMessage(client, interaction, options);
		markReplied(interaction);
		client.emit("messageCreate", message);
		return message;
	};

	responses.update = async (options?: unknown) => {
		assertCanRespond(interaction);
		const original = originalMessageFor(interaction);
		if (original) {
			const oldMessage = cloneMessage(original);
			applyPayloadToMessage(original, options);
			state.responseMessage = original;
			markReplied(interaction);
			emitMessageUpdate(client, oldMessage, original);
			return original;
		}
		const message = createResponseMessage(client, interaction, options);
		state.responseMessage = message;
		markReplied(interaction);
		client.emit("messageCreate", message);
		return message;
	};

	responses.deleteReply = async (message?: unknown) => {
		assertHasResponded(interaction);
		const target = (message instanceof Message ? message : state.responseMessage) as Message | undefined;
		if (target) {
			client.messagesById.delete(target.id);
			target.channel?.messages.cache.delete(target.id);
		}
		state.responseMessage = undefined;
	};

	responses.showModal = async (modal: unknown) => {
		assertCanRespond(interaction);
		state.shownModal = modal;
		markReplied(interaction);
		return undefined;
	};
}

/** The modal last passed to showModal(), for assertions in tests. */
export function getShownModal(interaction: Interaction): unknown {
	return stateFor(interaction).shownModal;
}

type MockAutocompleteResponses = {
	respond?: (choices?: unknown) => Promise<unknown>;
};

/** Patches AutocompleteInteraction.respond so choices are recorded without touching the API. */
function patchAutocompleteMethods(interaction: AutocompleteInteraction): void {
	const state = stateFor(interaction);

	(interaction as unknown as MockAutocompleteResponses).respond = async (choices?: unknown) => {
		if (interaction.responded) {
			throw new Error("Mock autocomplete interaction has already responded");
		}
		state.autocompleteChoices = Array.isArray(choices) ? [...choices] : [];
		interaction.responded = true;
	};
}

/** The choices last passed to respond() on an autocomplete interaction, for assertions in tests. */
export function getAutocompleteResponse(interaction: Interaction): unknown[] | undefined {
	return stateFor(interaction).autocompleteChoices;
}

function assertCanRespond(interaction: Interaction): void {
	const flags = interaction as unknown as { deferred?: boolean; replied?: boolean };
	if (flags.deferred || flags.replied) {
		throw new Error("Mock interaction has already been responded to");
	}
}

function assertHasResponded(interaction: Interaction): void {
	const flags = interaction as unknown as { deferred?: boolean; replied?: boolean };
	if (!flags.deferred && !flags.replied) {
		throw new Error("Mock interaction has not been responded to yet");
	}
}

function markReplied(interaction: Interaction): void {
	(interaction as unknown as { replied?: boolean }).replied = true;
}

function markDeferred(interaction: Interaction): void {
	(interaction as unknown as { deferred?: boolean }).deferred = true;
}

function createResponseMessage(client: MockSpacebarClient, interaction: Interaction, options: unknown): MockGuildMessage {
	const channel = interaction.channel;
	if (!channel || !isTextBasedChannel(channel)) {
		throw new Error("Mock interaction has no text channel to respond in");
	}
	const payload = toResponsePayload(options);
	return createMockMessage(client, channel, {
		content: payload.content ?? "",
		author: client.user ?? undefined,
		embeds: toRawEmbeds(payload.embeds),
		components: toRawComponents(payload.components),
	});
}

/** The message a component interaction was attached to, when the Interaction union allows it. */
function originalMessageFor(interaction: Interaction): Message | undefined {
	return (interaction as { message?: Message }).message;
}

function emitMessageUpdate(client: MockSpacebarClient, oldMessage: Message, newMessage: Message): void {
	client.emit("messageUpdate",
		oldMessage as OmitPartialGroupDMChannel<Message | PartialMessage>,
		newMessage as OmitPartialGroupDMChannel<Message>);
}

function applyPayloadToMessage(message: Message, options: unknown): void {
	const payload = toResponsePayload(options);
	if (payload.content !== undefined) {
		message.content = payload.content;
	}
	const embeds = toRawEmbeds(payload.embeds);
	if (embeds) {
		message.embeds = embeds.map(raw => construct<Embed>(Embed, [raw]));
	}
	const components = toRawComponents(payload.components);
	if (components) {
		// reuse discord.js's own component construction via a throwaway message patch
		const scratch = construct<Message>(Message, [message.client, { components }]);
		message.components = scratch.components;
	}
	message.editedTimestamp = Date.now();
}

type ResponsePayload = { content?: string; embeds?: unknown[]; components?: unknown[] };

function toResponsePayload(options: unknown): ResponsePayload {
	if (typeof options === "string") {
		return { content: options };
	}
	const payload = (options ?? {}) as { content?: string; embeds?: unknown[]; components?: unknown[] };
	return {
		content: payload.content,
		embeds: Array.isArray(payload.embeds) ? payload.embeds : undefined,
		components: Array.isArray(payload.components) ? payload.components : undefined,
	};
}