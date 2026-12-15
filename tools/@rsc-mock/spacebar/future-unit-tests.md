# Future Unit Tests — Spacebar Event Listeners

Inventory of every place this repo listens to (or consumes) a Spacebar event, so we can visit them later with `@rsc-mock/spacebar`'s `MockSpacebarClient`.

The mock client's primary purpose: smoke-test logic that results in **sending messages to Spacebar** or **editing embeds for Spacebar consumption**, without a live API connection.

⚠️ **Status: the mock exists, but nothing in this repo consumes it yet.** Spacebar is a future chat service — `getChatService()` (`packages/@rsc-sage/env/src/getChatService.ts`) returns `"discord"` (its union is `"discord" | "fluxer" | "stoat"`; spacebar isn't listed yet), and `sendTo` (`packages/@rsc-sage/core/src/sage-lib/discord/sendTo.ts:34`) is hardcoded to `@rsc-chat/discord-utils` with a TODO for per-service branching. There is no SpacebarBot, no handler dispatchers, and no listener registrations to inventory today. This file tracks what the mock can drive now and what a future Spacebar implementation will need to visit.

## Why this mock mirrors the Discord one

Spacebar is a **Discord-compatible** server — it reimplements the Discord REST + gateway API, and its own client is a discord.js fork. So `MockSpacebarClient` extends discord.js's `Client` exactly like `MockDiscordClient`, and simulates the **full Discord protocol, including interactions** (slash commands, buttons, select menus, modals, autocomplete). The two mocks are structurally identical; only the default fixture names differ (`@MockSpacebarUser`, "Mock Spacebar Server", `#MockSpacebarChannel` / `#MockSpacebarThread`, `@MockSpacebarRole`).

⚠️ **The critical caveat: real Spacebar compatibility is partial.** The mock assumes the *complete* Discord protocol, but a real self-hosted Spacebar implements only a subset (the project tracks gaps in its `missing-routes` repo), and interaction / slash-command support is the least certain area. **Tests passing against `MockSpacebarClient` do not guarantee they pass against a real Spacebar instance** — especially the 44 interaction-driven listeners. Treat the mock as a protocol-shaped test double, not a fidelity guarantee; validate against a live Spacebar container before trusting interaction flows there.

## How events will flow (once a Spacebar bot exists)

```
MockSpacebarClient.invoke(...)         (simulates gateway events)
  → client.on("messageCreate" | ...)   a future SpacebarBot registers these (real Client does the same)
    → handleMessage / handleInteraction / handleReaction   sage-lib/discord/handlers.ts (dispatchers)
      → messageListeners / interactionListeners / reactionListeners   (module-level arrays in handlers.ts)
        → individual testers + handlers   (the inventory below)
```

Because Spacebar speaks the Discord protocol, a future `@rsc-chat/spacebar` would reuse the existing discord.js-based handler dispatchers and listener registrations — the same 191 listeners as Discord, subject to the compatibility caveat above.

## Events the mock emits — `MockSpacebarClient`

Identical to `@rsc-mock/discord`; see `tools/@rsc-mock/discord/future-unit-tests.md` for the full table and line references. In short:

- `login()` emits `clientReady` (once), then `guildCreate` for every preloaded guild — each listener awaited, so `await client.login()` is a deterministic "world is live" barrier.
- `invoke(...)` simulates `messageCreate`, `messageUpdate`, `messageDelete`, `messageDeleteBulk`, `messageReactionAdd` / `messageReactionRemove`, and `interactionCreate`.
- Send paths (`channel.send`, `message.reply`, `webhook.send`, DM sends) emit `messageCreate`; `message.edit` emits `messageUpdate`; `message.delete()` emits `messageDelete`.
- Unlike Fluxer, **interactions are fully simulated** — `invoke("interactionCreate", { commandName } | { customId, values?, modalValues? })` builds real `ChatInputCommandInteraction` / `ButtonInteraction` / `StringSelectMenuInteraction` / `ModalSubmitInteraction`, with REST-free, observable response methods.

## Mock system gaps found while scouring

1. **No SpacebarBot to test against** — nothing registers listeners yet. When a bot is implemented, injecting the mock will likely need an `ActiveBot.load(bot, { client })`-style change (the Discord mock has the same gap).
2. **Real Spacebar compatibility is partial** — the single biggest risk. The mock simulates full Discord; a real instance may not, especially for interactions/slash commands (see caveat above). Mock-green ≠ spacebar-green.
3. **`message.react()` doesn't emit** `messageReactionAdd` — it persists the reaction only. Decide whether to emit (the reactor would be the bot user, which handlers ignore). Same decision point as the Discord mock.
4. **Full-stack handler tests need env setup** — `process.env.botToken` (only if a real client logs in), `process.env.superUserId` **before first access** (`getId` caches on first use and throws when missing), and the service's cache `setSageId(...)`. Spacebar equivalents don't exist yet; revisit when a bot lands.
5. **Webhook dialog path** works against the mock (permission checks pass because `@MockSpacebarRole` has ADMINISTRATOR), but needs the service cache's sage id set.
6. **Command handlers may need game data** (`registerAndLoadPf2eData`, `DataTable.initialize().populate()` in app.ts) — heavy for unit tests; stub or skip per test.

## Test recipe

```ts
import { MockSpacebarClient } from "@rsc-mock/spacebar";
import type { Message } from "discord.js";

test("posts a response to !sage-help", async () => {
	const client = new MockSpacebarClient();
	await client.login("mock-token");

	let response: Message | undefined;
	client.on("messageCreate", msg => {
		if (msg.content !== "!sage-help") response = msg;
	});

	await client.invoke("messageCreate", { content: "!sage-help" });

	expect(response).toBeDefined();
});

test("responds to a slash command", async () => {
	const client = new MockSpacebarClient();

	let response: Message | undefined;
	client.on("messageCreate", msg => { if (msg.author?.bot) response = msg; });

	client.on("interactionCreate", async i => {
		if (i.isCommand()) await i.reply({ content: "Help text" });
	});

	await client.invoke("interactionCreate", { commandName: "help" });

	expect(response?.content).toBe("Help text");
});
```

- `invoke` awaits async listeners, so the response has been sent by the time it resolves.
- Responses via `channel.send` / `message.reply` / `webhook.send` / interaction `reply`/`followUp` all emit `messageCreate`; `editReply`/`update` emit `messageUpdate`.
- Sent messages preserve `embeds` and `components` — assert buttons/select menus with `message.resolveComponent(customId)` (null when absent); `interaction.update({ components })` replaces them on the original message.
- Interaction kinds: `{ commandName }` → slash command (add `options`), `{ customId }` → button, `{ customId, values }` → select menu, `{ customId, modalValues }` → modal submit (fields readable via `interaction.fields.getTextInputValue`).
- Autocomplete: pass an option with `focused: true` (e.g. `{ commandName: "sheet", options: [{ name: "query", value: "te", focused: true }] }`) → `AutocompleteInteraction`; handlers read `interaction.options.getFocused()` and answer with `interaction.respond(choices)` (assert via `getAutocompleteResponse(interaction)`).
- Default mock data always exists: `@MockSpacebarUser`, "Mock Spacebar Server" (owner, `@MockSpacebarRole`), `#MockSpacebarChannel` + thread `#MockSpacebarThread` with messages. Add fixtures via `./config/spacebar-mock-data.json` or `{ dataPath }`.
- Use a fresh client per test, or `client.reset()` to discard invoked state; `destroy()` clears everything and blocks further use.

## Listener Inventory

Spacebar would reuse the Discord listener set (same discord.js-based dispatchers and commands). Rather than duplicate it, reference `tools/@rsc-mock/discord/future-unit-tests.md`, which holds the full 191-entry inventory. Breakdown and Spacebar notes:

### Message-driven (drivable via `invoke("messageCreate")`) — 144 in the Discord inventory

All drivable against `MockSpacebarClient` exactly as against the Discord mock. When a SpacebarBot is implemented, revisit these 144 entries as the reference set.

### Interaction-driven (drivable via `invoke("interactionCreate")`) — 44 in the Discord inventory

Unlike Fluxer (no interactions), Spacebar's mock **does** simulate these. But see the critical caveat: real Spacebar's interaction/slash-command support is partial and unverified, so a green mock test here is necessary-but-not-sufficient for real Spacebar. Validate against a live container before trusting any of the 44.

### Reaction-driven (drivable via `invoke("messageReactionAdd" / "messageReactionRemove")`) — 3 in the Discord inventory

`processDelete`, `processPin`, `dialogLookup` — drivable against the mock as-is.