# Future Unit Tests — Fluxer Event Listeners

Inventory of every place this repo listens to (or consumes) a Fluxer event, so we can visit them later with `@rsc-mock/fluxer`'s `MockFluxerClient`.

The mock client's primary purpose: smoke-test logic that results in **sending messages to Fluxer** or **editing embeds for Fluxer consumption**, without a live API connection.

⚠️ **Status: the mock exists, but nothing in this repo consumes it yet.** Fluxer is a future chat service — `getChatService()` (`packages/@rsc-sage/env/src/getChatService.ts`) returns `"discord"`, and `sendTo` (`packages/@rsc-sage/core/src/sage-lib/discord/sendTo.ts:34`) is hardcoded to `@rsc-chat/discord-utils` with a TODO for discord/fluxer/spacebar branching. There is no FluxerBot, no handler dispatchers, and no listener registrations to inventory today. This file tracks what the mock can drive now and what a future Fluxer implementation will need to visit.

## How events will flow (once a Fluxer bot exists)

```
MockFluxerClient.invoke(...)          (simulates gateway events)
  → client.on("messageCreate" | ...)   a future FluxerBot registers these (real Client does the same)
    → message handlers                 (dispatchers TBD — discord's live in sage-lib/discord/handlers/)
      → individual testers + handlers   (the inventory below)
```

Key difference from Discord: **Fluxer has no interactions** (no slash commands, buttons, select menus, or modals), so `invoke` covers message and reaction events only. Every interaction-driven listener in the Discord inventory would need a message-based redesign (or exclusion) on Fluxer.

## Events the mock emits today — `MockFluxerClient`

| Event | Emitted by | Notes |
| --- | --- | --- |
| `ready` | `login()` (:71) | awaited — `await client.login()` is a deterministic "world is live" barrier; listener errors reject login |
| `guildCreate` | `login()` (:76) | emitted for every preloaded guild after `ready`, each listener awaited |
| `messageCreate` | `invoke("messageCreate")`; also `channel.send`, `message.reply`, `webhook.send`, DM sends (`user.send`) | sent messages persist in the message cache and `messagesById` |
| `messageUpdate` | `invoke("messageUpdate")`; also `message.edit` | invoke returns `[oldMessage, newMessage]`; edit emits with a cloned old message |
| `messageDelete` | `invoke("messageDelete")`; also `message.delete()` | emits a gateway-shaped `PartialMessage` payload |
| `messageDeleteBulk` | `invoke("messageDeleteBulk", { messages } \| { count })` | emits a `MessageDeleteBulkPayload` with partials |
| `messageReactionAdd`, `messageReactionRemove` | `invoke(...)` | persists on `message.reactions`; note: `message.react()` persists but does **not** emit (decision point) |

## Mock system gaps found while scouring

1. **No FluxerBot to test against** — nothing registers listeners yet. When a bot is implemented, injecting the mock will likely need an `ActiveBot.load(bot, { client })`-style change (the Discord mock has the same gap).
2. **Fluxer has no interactions** — `invoke` cannot simulate slash commands, buttons, or modals. The 44 interaction-driven listeners in the Discord inventory (`tools/@rsc-mock/discord/future-unit-tests.md`) have no Fluxer equivalent and would need message-based redesigns.
3. **`message.react()` doesn't emit** `messageReactionAdd` — it persists the reaction only (`internal/messages.ts:124`). Decide whether to emit (the reactor would be the bot user, which handlers ignore). Same decision point as the Discord mock.
4. **No send path to test yet** — `sendTo` is hardcoded to Discord; there is no fluxer branch in `@rsc-chat` (only `discord-utils` exists). Embed-splitting and send logic can't be smoke-tested until a fluxer send path exists.
5. **Env setup unknown** — Discord's full-stack tests need `process.env.botToken`, `process.env.superUserId` (cached on first access), and `DiscordCache.setSageId(...)`. Fluxer equivalents don't exist yet; revisit when a bot lands.
6. **Webhook path works offline** — `channel.createWebhook` → `webhook.send` creates a persisted message and emits `messageCreate`; permission checks pass because mock roles have ADMINISTRATOR. No `DiscordCache`-style prerequisite found yet.

## Test recipe

```ts
import { MockFluxerClient } from "@rsc-mock/fluxer";
import type { Message } from "@fluxerjs/core";

test("posts a response to !sage-help", async () => {
	const client = new MockFluxerClient();
	await client.login("mock-token");

	let response: Message | undefined;
	client.on("messageCreate", msg => {
		if (msg.content !== "!sage-help") response = msg;
	});

	await client.invoke("messageCreate", { content: "!sage-help" });

	expect(response).toBeDefined();
});
```

- `invoke` awaits async listeners, so the response has been sent by the time it resolves.
- Responses via `channel.send` / `message.reply` / `webhook.send` / DM sends all emit `messageCreate`; `message.edit` emits `messageUpdate`.
- Sent messages preserve `embeds` (builders and raw data both normalize to wire format) — assert on `message.embeds`.
- References resolve flexibly: users by id, username, or `@username`; channels by id or `#name`; messages by instance, id, or exact content (defaults: last message in `#MockFluxerChannel`, author `@MockFluxerUser`).
- Reactions: `invoke("messageReactionAdd", { emoji: "🎲" | "<:name:id>", message?, user? })`; custom emoji key on `name:id`.
- Default mock data always exists: `@MockFluxerUser`, "Mock Fluxer Server" (owner, `@MockFluxerRole` with ADMINISTRATOR), `#MockFluxerChannel` + thread `#MockFluxerThread` with messages. The bot (`MockSage`) is a member of every mock guild, so `guild.members.me` and permission checks work. Add fixtures via `./config/fluxer-mock-data.json` or `{ dataPath }`.
- Fluxer ids are **strings** (snowflake epoch 1420070400000), not BigInts like discord.js.
- Use a fresh client per test, or `client.reset()` to discard invoked state; `destroy()` clears everything and blocks further use.
- Unpatched REST calls throw instead of hitting the network — fail-fast by design.

## Listener Inventory

### Message-driven (drivable today via `invoke("messageCreate")`) — 0

None yet. When a FluxerBot is implemented, revisit the Discord message-driven inventory (144 entries in `tools/@rsc-mock/discord/future-unit-tests.md`) as the reference for what needs a Fluxer counterpart.

### Interaction-driven — n/a

Fluxer has no interactions; the Discord inventory's 44 interaction-driven listeners do not apply.

### Reaction-driven (drivable today via `invoke("messageReactionAdd" / "messageReactionRemove")`) — 0

None yet. The Discord inventory's 3 reaction-driven listeners (`processDelete`, `processPin`, `dialogLookup`) are the reference set.