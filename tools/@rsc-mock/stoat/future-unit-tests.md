# Future Unit Tests — Stoat Event Listeners

Inventory of every place this repo listens to (or consumes) a Stoat event, so we can visit them later with `@rsc-mock/stoat`'s `MockStoatClient`.

The mock client's primary purpose: smoke-test logic that results in **sending messages to Stoat** or **editing embeds for Stoat consumption**, without a live API connection.

⚠️ **Status: the mock exists, but nothing in this repo consumes it yet.** Stoat is a future chat service — `getChatService()` (`packages/@rsc-sage/env/src/getChatService.ts`) returns `"discord"`, and its union is currently `"discord" | "fluxer" | "spacebar"` (stoat isn't listed yet). `sendTo` (`packages/@rsc-sage/core/src/sage-lib/discord/sendTo.ts:34`) is hardcoded to `@rsc-chat/discord-utils` with a TODO for per-service branching. There is no StoatBot, no handler dispatchers, and no listener registrations to inventory today. This file tracks what the mock can drive now and what a future Stoat implementation will need to visit.

## How events will flow (once a Stoat bot exists)

```
MockStoatClient.invoke(...)          (simulates gateway events)
  → client.on("messageCreate" | ...)   a future StoatBot registers these (real Client does the same)
    → message handlers                 (dispatchers TBD — discord's live in sage-lib/discord/handlers/)
      → individual testers + handlers   (the inventory below)
```

Key differences from Discord: **Stoat has no interactions** (no slash commands, buttons, select menus, or modals), so `invoke` covers message and reaction events only. Every interaction-driven listener in the Discord inventory would need a message-based redesign (or exclusion) on Stoat.

## Events the mock emits today — `MockStoatClient`

| Event | Emitted by | Notes |
| --- | --- | --- |
| `ready` | `loginBot()` | awaited — `await client.loginBot()` is a deterministic "world is live" barrier; listener errors reject login. The ready signal (`client.ready()`) is flipped through the real gateway pipeline, so it reads `true` after login exactly like production |
| `messageCreate` | `invoke("messageCreate")`; also `channel.sendMessage`, `message.reply`, webhook posts (`api.post("/webhooks/{id}/{token}")`), DM sends | sent messages persist in the message collection and `messagesById`; `channel.lastMessageId` is updated like the real gateway |
| `messageUpdate` | `invoke("messageUpdate")`; also `message.edit` | stoat's order is **(newMessage, previousSnapshot)** — the opposite of fluxer's `(old, new)`; `previous` is a hydrated store snapshot, not a Message |
| `messageDelete` | `invoke("messageDelete")`; also `message.delete()` | emits the **hydrated store object** (not a Message instance), then removes it — mirroring the gateway |
| `messageDeleteBulk` | `invoke("messageDeleteBulk", { messages } \| { count })`; also `channel.deleteMessages` | emits `(snapshots[], channel)` |
| `messageReactionAdd`, `messageReactionRemove` | `invoke(...)`; also `message.react()` / `message.unreact()` (as the bot user) | stoat reactions are `ReactiveMap<emoji, Set<userId>>` — the emoji string is the key (unicode emoji as-is; custom emoji by id), and each value is the set of users who reacted. Duplicate add / missing remove reject (the real gateway silently ignores both) |
| `messageReactionRemoveEmoji` | `invoke("messageReactionRemoveEmoji")`; also `message.unreact(emoji, true)` | strips the whole emoji key for every user |

## Mock system gaps found while scouring

1. **No StoatBot to test against** — nothing registers listeners yet. When a bot is implemented, injecting the mock will likely need an `ActiveBot.load(bot, { client })`-style change (the Discord mock has the same gap).
2. **Stoat has no interactions** — `invoke` cannot simulate slash commands, buttons, or modals. The 44 interaction-driven listeners in the Discord inventory (`tools/@rsc-mock/discord/future-unit-tests.md`) have no Stoat equivalent and would need message-based redesigns.
3. **`stoat-api@0.8.9-4` ships broken `.d.ts` files** — `lib/types.d.ts` imports `'./schema'` without the `.js` extension, which fails under `nodenext` ESM resolution (suppressed by `skipLibCheck`). Every API-derived type (`Message`, `Channel`, `DataMessageSend`, ...) resolves to `any` in this repo. Runtime is unaffected (the `.js` files use proper extensions). The mock works around it with explicit callback annotations; a `pnpm patch` adding the extensions would restore real typing if a Stoat implementation wants it.
4. **Webhook hydration debug noise** — `channel.createWebhook` passes the full `Webhook` schema through stoat's hydration, which logs `Skipping key creator_id/permissions during hydration!` (console.debug). The real client produces the same noise; it's harmless.
5. **Webhook messages are authored by the webhook id** — `message.author` is `undefined` for them (webhooks aren't users); `message.username` resolves to the webhook name via the `webhook` field. This mirrors production, but handlers must not assume `author` exists.
6. **No send path to test yet** — `sendTo` is hardcoded to Discord; there is no stoat branch in `@rsc-chat` (only `discord-utils` exists). Embed-splitting and send logic can't be smoke-tested until a stoat send path exists. Stoat embeds are raw `SendableEmbed` data (no builder class like discord.js's `EmbedBuilder`); the mock normalizes them to Text embeds.
7. **Env setup unknown** — Discord's full-stack tests need `process.env.botToken`, `process.env.superUserId` (cached on first access), and `DiscordCache.setSageId(...)`. Stoat equivalents don't exist yet; revisit when a bot lands.
8. **Bulk fetch/search fail fast** — `channel.fetchMessages`, `fetchMessagesWithUsers`, `search`, and `server.fetchMembers`/`syncMembers` still hit the REST stub and throw. Only single-message fetch (`channel.fetchMessage`) resolves from the mock registry. Add patches if a bot needs them.
9. **`pin`/`unpin` only flip the flag** — no system message or `messageUpdate` event is emitted, unlike production.
10. **Stoat has no threads** — the mock world supports text channels only; DMs are created through `user.openDM()`. The Discord/Fluxer thread inventories have no Stoat equivalent.

## Test recipe

```ts
import { MockStoatClient } from "@rsc-mock/stoat";
import type { Message } from "stoat.js";

test("posts a response to !sage-help", async () => {
	const client = new MockStoatClient();
	await client.loginBot("mock-token");

	let response: Message | undefined;
	client.on("messageCreate", msg => {
		if (msg.content !== "!sage-help") response = msg;
	});

	await client.invoke("messageCreate", { content: "!sage-help" });

	expect(response).toBeDefined();
});
```

- `invoke` awaits async listeners, so the response has been sent by the time it resolves.
- Responses via `channel.sendMessage` / `message.reply` / webhook posts / DM sends all emit `messageCreate`; `message.edit` emits `messageUpdate`.
- Sent messages preserve `embeds` (raw data normalizes to Text embeds) — assert on `message.embeds`.
- References resolve flexibly: users by id, username, or `@username`; channels by id or `#name`; messages by instance, id, or exact content (defaults: last message in `#MockStoatChannel`, author `@MockStoatUser`).
- Reactions: `invoke("messageReactionAdd", { emoji: "🎲" | "<custom-emoji-id>", message?, user? })`; the emoji string is the map key as-is.
- Default mock data always exists: `@MockStoatUser`, "Mock Stoat Server" (owner, `@MockStoatRole`), `#MockStoatChannel` with messages. The bot (`MockSage`) is a member of every mock server and is `privileged`, so `server.member` and all permission checks pass. Add fixtures via `./config/stoat-mock-data.json` or `{ dataPath }`.
- Stoat ids are **ULIDs** (26-char Crockford base32), not snowflakes — `message.createdAt` decodes the timestamp from the id.
- Collections are solid-js-backed: use `client.messages.get(id)`, `client.channels.toList()`, `collection.size()` (a method!), not `.get()`/`.size` on plain maps. The mock's `messagesById` Map is the insertion-ordered registry for channel-scoped lookups.
- Use a fresh client per test, or `client.reset()` to discard invoked state; `destroy()` clears everything and blocks further use.
- Unpatched REST calls throw instead of hitting the network — fail-fast by design (webhook execute is the one accepted route).

## Listener Inventory

### Message-driven (drivable today via `invoke("messageCreate")`) — 0

None yet. When a StoatBot is implemented, revisit the Discord message-driven inventory (144 entries in `tools/@rsc-mock/discord/future-unit-tests.md`) as the reference for what needs a Stoat counterpart.

### Interaction-driven — n/a

Stoat has no interactions; the Discord inventory's 44 interaction-driven listeners do not apply.

### Reaction-driven (drivable today via `invoke("messageReactionAdd" / "messageReactionRemove")`) — 0

None yet. The Discord inventory's 3 reaction-driven listeners (`processDelete`, `processPin`, `dialogLookup`) are the reference set.