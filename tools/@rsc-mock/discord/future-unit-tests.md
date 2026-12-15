# Future Unit Tests — Discord Event Listeners

Inventory of every place this repo listens to (or consumes) a Discord event, so we can visit them later with `@rsc-mock/discord`'s `MockDiscordClient`.

The mock client's primary purpose: smoke-test logic that results in **sending messages to Discord** or **editing embeds for Discord consumption**, without a live API connection.

## How events flow

```
MockDiscordClient.invoke(...)          (simulates gateway events)
  → client.on("messageCreate" | ...)   ActiveBot.ts registers these (real Client does the same)
    → handleMessage / handleInteraction / handleReaction   sage-lib/discord/handlers.ts (dispatchers)
      → messageListeners / interactionListeners / reactionListeners   (module-level arrays in handlers.ts)
        → individual testers + handlers   (the inventory below)
```

Listener registration mechanisms (in `packages/@rsc-sage/core/src/sage-lib/discord/handlers/`):

- `handlers.ts` — `registerMessageListener` / `registerInteractionListener` / `registerReactionListener` + the three dispatchers.
- `registerListeners.ts` — `registerListeners({ commands, handler | interaction | message | reaction })`, the workhorse. Note: `handler` registers **both** an interaction and a message listener; the reaction branch is dead code (`Unregistered Reaction Handler` debug log).
- `registerCommand.ts` / `registerCommandRegex.ts` — thin message-listener wrappers.

⚠️ Listener arrays are module-level global state with no unregister — `registerCommandHandlers()` twice in one process duplicates every listener. Vitest isolates test files per worker, so register once per file (or guard it).

## Direct client event registrations — `ActiveBot.ts`

| Event | Line | Handler | Mock support |
| --- | --- | --- | --- |
| `clientReady` (once) | :52 | sets presence/activity, `ActiveBot.active = this`, DMs super user | ✅ emitted by `login()` (awaited — `ActiveBot.active` is set when login resolves) |
| `guildCreate` | :76 | `initializeServer(guild)` (Server repo init) | ✅ emitted by `login()` for every preloaded guild, after clientReady (awaited; note ActiveBot's handler fires `initializeServer` without returning it, so repo init still completes in the background) |
| `interactionCreate` | :97 | `handleInteraction` | ✅ `invoke("interactionCreate", { commandName } \| { customId, values?, modalValues? })` — builds real ChatInputCommandInteraction / ButtonInteraction / StringSelectMenuInteraction / ModalSubmitInteraction; `reply`/`deferReply`/`editReply`/`followUp`/`update`/`showModal` are REST-free and observable |
| `messageCreate`, `messageUpdate` | :112 | `handleMessage` | ✅ `invoke("messageCreate" / "messageUpdate")`; also emitted by `channel.send`, `message.reply`, `webhook.send`, DM sends, and `message.edit` |
| `messageDelete` | :128 | `setDeleted(id)` | ✅ `invoke("messageDelete")`; also emitted by `message.delete()` |
| `messageDeleteBulk` | :129 | `setDeleted(id)` per message | ✅ `invoke("messageDeleteBulk", { messages } \| { count })` — emits a `Collection<Snowflake, Message>` of the deleted messages |
| `messageReactionAdd`, `messageReactionRemove` | :133 | `handleReaction` | ✅ `invoke(...)`; persists on `message.reactions`. Note: `message.react()` persists but does **not** emit (decision point) |

Commented-out TODO listeners in the same file (not implemented, listed for completeness): `guildDelete`, `guildBanAdd/Remove`, `guildMemberUpdate/Remove`, `channelCreate/Delete/PinsUpdate/Update`, `threadCreate/Delete/ListSync/MemberUpdate/MembersUpdate/Update`, `userUpdate`, `webhookUpdate`, `messageReactionRemoveAll/RemoveEmoji`.

## Other client usage (not event listeners)

- `packages/@rsc-sage/core/src/sage-utils/PixelsRelayServer.ts:79-83` — separate `Client`; `once("ready")` is only a connection gate, client used for `guilds.fetch` (REST). Uses the deprecated `"ready"` event name.
- `packages/@rsc-chat/discord-utils/test/DiscordCache/DiscordCache.test.ts` — live-API test (real `login()`); not a mock target.

## Mock system gaps found while scouring

1. **`message.react()` doesn't emit** `messageReactionAdd` — it persists the reaction only. Decide whether to emit (the reactor would be the bot user, which handlers ignore).
2. **Full-stack handler tests need env setup**: `process.env.botToken` (only if ActiveBot logs in a real client), `process.env.superUserId` **before first access** (`getId` caches on first use and throws when missing), `DiscordCache.setSageId(...)`.
3. **ActiveBot constructs its own `Client`** (`ActiveBot.ts:45`) — injecting a mock requires the proposed `ActiveBot.load(bot, { client })` change (proposed, not implemented).
4. **Webhook dialog path** (`sendWebhook` → `fetchOrCreateWebhook`) works against the mock, but needs `DiscordCache.setSageId` set; permission checks pass because `@MockDiscordRole` has ADMINISTRATOR.
5. **Command handlers may need game data** (`registerAndLoadPf2eData`, `DataTable.initialize().populate()` in app.ts) — heavy for unit tests; stub or skip per test.

## Test recipe

```ts
import { MockDiscordClient } from "@rsc-mock/discord";
import type { Message } from "discord.js";

test("posts a response to !sage-help", async () => {
	const client = new MockDiscordClient();
	await client.login("mock-token");

	let response: Message | undefined;
	client.on("messageCreate", msg => {
		if (msg.content !== "!sage-help") response = msg;
	});

	await client.invoke("messageCreate", { content: "!sage-help" });

	expect(response).toBeDefined();
});

test("responds to a slash command", async () => {
	const client = new MockDiscordClient();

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
- Default mock data always exists: `@MockDiscordUser`, "Mock Discord Server" (owner, `@MockDiscordRole`), `#MockDiscordChannel` + thread `#MockDiscordThread` with messages. Add fixtures via `./config/discord-mock-data.json` or `{ dataPath }`.
- Use a fresh client per test, or `client.reset()` to discard invoked state.

## Listener Inventory

### Message-driven (drivable today via `invoke("messageCreate")`) — 144

- `gameSystems/p20/characterWealth.ts:203` — `character|wealth`, `starting|wealth`
- `gameSystems/p20/dcs.ts:300` — `PF2E|DCs`, `SF2E|DCs`, `Finder|DCs`, `P20|DCs`
- `gameSystems/p20/earnIncome.ts:497` — `pfs|income`
- `gameSystems/p20/earnIncome.ts:498` — `earn|income`, `income|earned`
- `gameSystems/p20/encounterBuilder.ts:648` — `encounter|builder`
- `sage-lib/sage/commands/admin/bot.ts:173` — `bot|details`
- `sage-lib/sage/commands/admin/bot.ts:174` — `code|version`
- `sage-lib/sage/commands/admin/bot.ts:175` — `bot|set|search|status`
- `sage-lib/sage/commands/admin/bot.ts:176` — `bot|set|pathbuilder|import|status`
- `sage-lib/sage/commands/admin/channel.ts:210` — `channel|details`
- `sage-lib/sage/commands/admin/channel.ts:211` — `channel|list|server`
- `sage-lib/sage/commands/admin/channel.ts:212` — `channel|list|game`
- `sage-lib/sage/commands/admin/channel.ts:213` — `channel|list`
- `sage-lib/sage/commands/admin/channel.ts:214` — `channel|update`, `channel|set`
- `sage-lib/sage/commands/admin/channel.ts:215` — `channel`, `channel|help`
- `sage-lib/sage/commands/admin/color.ts:431` — `color|list|bot`
- `sage-lib/sage/commands/admin/color.ts:432` — `color|list|server`
- `sage-lib/sage/commands/admin/color.ts:433` — `color|list|game`
- `sage-lib/sage/commands/admin/color.ts:434` — `color|list`
- `sage-lib/sage/commands/admin/color.ts:436` — `color|get|bot`
- `sage-lib/sage/commands/admin/color.ts:437` — `color|get|server`
- `sage-lib/sage/commands/admin/color.ts:438` — `color|get|game`
- `sage-lib/sage/commands/admin/color.ts:439` — `color|get`
- `sage-lib/sage/commands/admin/color.ts:441` — `color|set|server`
- `sage-lib/sage/commands/admin/color.ts:442` — `color|set|game`
- `sage-lib/sage/commands/admin/color.ts:443` — `color|set`
- `sage-lib/sage/commands/admin/color.ts:445` — `color|sync|server`
- `sage-lib/sage/commands/admin/color.ts:446` — `color|sync|game`
- `sage-lib/sage/commands/admin/color.ts:447` — `color|sync`
- `sage-lib/sage/commands/admin/color.ts:449` — `color|unset|server`
- `sage-lib/sage/commands/admin/color.ts:450` — `color|unset|game`
- `sage-lib/sage/commands/admin/color.ts:451` — `color|unset`
- `sage-lib/sage/commands/admin/emoji.ts:422` — `emoji|list|bot`
- `sage-lib/sage/commands/admin/emoji.ts:423` — `emoji|list|server`
- `sage-lib/sage/commands/admin/emoji.ts:424` — `emoji|list|game`
- `sage-lib/sage/commands/admin/emoji.ts:425` — `emoji|list`
- `sage-lib/sage/commands/admin/emoji.ts:427` — `emoji|get|bot`
- `sage-lib/sage/commands/admin/emoji.ts:428` — `emoji|get|server`
- `sage-lib/sage/commands/admin/emoji.ts:429` — `emoji|get|game`
- `sage-lib/sage/commands/admin/emoji.ts:430` — `emoji|get`
- `sage-lib/sage/commands/admin/emoji.ts:432` — `emoji|set|server`
- `sage-lib/sage/commands/admin/emoji.ts:433` — `emoji|set|game`
- `sage-lib/sage/commands/admin/emoji.ts:434` — `emoji|set`
- `sage-lib/sage/commands/admin/emoji.ts:436` — `emoji|sync|server`
- `sage-lib/sage/commands/admin/emoji.ts:437` — `emoji|sync|game`
- `sage-lib/sage/commands/admin/emoji.ts:438` — `emoji|sync`
- `sage-lib/sage/commands/admin/emoji.ts:440` — `emoji|unset|server`
- `sage-lib/sage/commands/admin/emoji.ts:441` — `emoji|unset|game`
- `sage-lib/sage/commands/admin/emoji.ts:442` — `emoji|unset`
- `sage-lib/sage/commands/admin/game/game.ts:21` — `game|toggle|dice|ping`
- `sage-lib/sage/commands/admin/game/gCmdCurrency.ts:259` — `currency|add`
- `sage-lib/sage/commands/admin/game/gCmdCurrency.ts:260` — `currency|remove`
- `sage-lib/sage/commands/admin/game/gCmdCurrency.ts:261` — `currency|details`
- `sage-lib/sage/commands/admin/game/gCmdCurrency.ts:262` — `currency|toggle`
- `sage-lib/sage/commands/admin/game/gCmdCurrency.ts:263` — `currency|audit`
- `sage-lib/sage/commands/admin/game/index.ts:35` — `game|create`, `create|game`
- `sage-lib/sage/commands/admin/game/index.ts:36` — `game|details`, `Game Details`
- `sage-lib/sage/commands/admin/game/index.ts:37` — `game|update`, `update|game`
- `sage-lib/sage/commands/admin/game/index.ts:38` — `game|archive`, `archive|game`
- `sage-lib/sage/commands/admin/game/index.ts:39` — `game`, `game|help`, `gm`, `gm|help`, `player`, `player|help`
- `sage-lib/sage/commands/admin/game/role.ts:70` — `game|role|list`
- `sage-lib/sage/commands/admin/game/role.ts:71` — `game|role|add`, `game|role|create`, `game|role|set`
- `sage-lib/sage/commands/admin/game/role.ts:72` — `game|role|remove`, `game|role|delete`, `game|role|unset`
- `sage-lib/sage/commands/admin/gameCharacter.ts:13` — `pc|list`, `pcs|list`, `npc|list`, `npcs|list`, `companion|list`, `minion|list`
- `sage-lib/sage/commands/admin/gameCharacter.ts:14` — `pc|create`, `npc|create`, `companion|create`, `minion|create`
- `sage-lib/sage/commands/admin/gameCharacter.ts:15` — `/(?<object>pc|npc|companion|minion|gm)\s*(?<verb>details|update|stats)/i`, `/(?<alias>\w+)/i`
- `sage-lib/sage/commands/admin/gameCharacter.ts:16` — `pc|delete`, `npc|delete`, `companion|delete`, `minion|delete`
- `sage-lib/sage/commands/admin/gameCharacter.ts:17` — `pc|auto|on`, `gm|auto|on`, `npc|auto|on`, `minion|auto|on`, `companion|auto|on`
- `sage-lib/sage/commands/admin/gameCharacter.ts:18` — `/(?<object>pc|npc|companion|minion|gm)\s*(?<verb>import)/i`
- `sage-lib/sage/commands/admin/gameCharacter.ts:19` — `/(?<object>pc|npc|companion|minion|gm)\s*(?<verb>export)/i`
- `sage-lib/sage/commands/admin/gameCharacter.ts:21` — `pc|auto|off`, `gm|auto|off`, `npc|auto|off`, `minion|auto|off`, `companion|auto|off`
- `sage-lib/sage/commands/admin/macro.ts:57` — `macros`, `macro|list`
- `sage-lib/sage/commands/admin/macro.ts:58` — `macro|details`
- `sage-lib/sage/commands/admin/macro.ts:59` — `macro|set`
- `sage-lib/sage/commands/admin/server/admin.ts:219` — `admin|list`
- `sage-lib/sage/commands/admin/server/admin.ts:220` — `admin|add`, `add|admin`
- `sage-lib/sage/commands/admin/server/admin.ts:221` — `admin|update`, `update|admin`
- `sage-lib/sage/commands/admin/server/admin.ts:222` — `admin|remove`, `remove|admin`
- `sage-lib/sage/commands/admin/server/admin.ts:223` — `admin`, `admin|help`
- `sage-lib/sage/commands/admin/server/prefix.ts:77` — `prefix|set`
- `sage-lib/sage/commands/admin/server/prefix.ts:78` — `prefix|get`
- `sage-lib/sage/commands/admin/server/prefix.ts:79` — `prefix|sync`
- `sage-lib/sage/commands/admin/server/prefix.ts:80` — `prefix|unset`
- `sage-lib/sage/commands/admin/server/role.ts:100` — `server|role|remove`, `server|role|delete`, `server|role|unset`
- `sage-lib/sage/commands/admin/server/role.ts:98` — `server|role|list`
- `sage-lib/sage/commands/admin/server/role.ts:99` — `server|role|set`
- `sage-lib/sage/commands/admin/server/server.ts:89` — `server|details`
- `sage-lib/sage/commands/admin/server/server.ts:90` — `server|update`
- `sage-lib/sage/commands/admin/shutdown.ts:8` — `shutdown`
- `sage-lib/sage/commands/admin/user/alias.ts:285` — `alias|help`, `alias`
- `sage-lib/sage/commands/admin/user/alias.ts:286` — `alias|list`
- `sage-lib/sage/commands/admin/user/alias.ts:287` — `alias|set`, `alias|add`, `alias|create`
- `sage-lib/sage/commands/admin/user/alias.ts:288` — `alias|details`, `alias|view`
- `sage-lib/sage/commands/admin/user/alias.ts:289` — `alias|unset`, `alias|remove`, `alias|delete`
- `sage-lib/sage/commands/admin/user/user.ts:162` — `user|set`, `user|update`
- `sage-lib/sage/commands/admin/user/user.ts:163` — `user|details`, `User Details`
- `sage-lib/sage/commands/cal.ts:104` — `Finder|calendar`, `Finder|cal`
- `sage-lib/sage/commands/cal.ts:105` — `Finder|date`, `Finder|today`
- `sage-lib/sage/commands/deck.ts:695` — `/(deck\s*reset)/i`
- `sage-lib/sage/commands/deck.ts:696` — `/(deck\s*shuffle)/i`
- `sage-lib/sage/commands/deck.ts:697` — `/(deck\s*draw)/i`
- `sage-lib/sage/commands/deck.ts:698` — `/(deck\s*discard)/i`
- `sage-lib/sage/commands/deck.ts:699` — `/(deck\s*play)/i`
- `sage-lib/sage/commands/deck.ts:700` — `/(deck\s*show)/i`
- `sage-lib/sage/commands/deck.ts:701` — `/(decks\s*(show|reveal\s*(hand|spread)))/i`
- `sage-lib/sage/commands/dialog.ts:65` — `isDialog`
- `sage-lib/sage/commands/dice.ts:315` — `hasUnifiedDiceCommand`
- `sage-lib/sage/commands/dice/diceTest.ts:271` — `dice|test`
- `sage-lib/sage/commands/help.ts:35` — `help`
- `sage-lib/sage/commands/import.ts:78` — `import|essence20-pdf`, `import|essence20`, `import|e20`
- `sage-lib/sage/commands/import.ts:83` — `import|pathbuilder-2e`, `import|pathfinder2e`, `import|pf2e`, `import|starfinder2e`, `import|sf2e`
- `sage-lib/sage/commands/import.ts:88` — `import|starfinder1e`, `import|sf1e`
- `sage-lib/sage/commands/import.ts:93` — `reimport`
- `sage-lib/sage/commands/map/mapActiveHandler.ts:111` — `map|activate`
- `sage-lib/sage/commands/map/mapImportHandler.ts:84` — `mapImportTester`
- `sage-lib/sage/commands/map/mapMoveHandler.ts:366` — `map|move`
- `sage-lib/sage/commands/pf2e/listObjectsBy.ts:60` — `/^\s*list\s*(weapons|armou?r|spells)\s*by\s*(trait)?\s*(\w+)$/i`
- `sage-lib/sage/commands/pf2e/listObjectsBy.ts:61` — `/^\s*list\s*(deities|gods)\s*by\s*(domain)?\s*(\w+)$/i`
- `sage-lib/sage/commands/pfs/pfs.ts:106` — `/^pfs\s*tier\s+(\d+-\d+)\s+(\d+)(?:\s+|\s*,\s*)(\d+)(?:\s+|\s*,\s*)(\d+)(?:\s+|\s*,\s*)(\d+)((?:\s+|\s*,\s*)\d+)?((?:\s+|\s*,\s*)\d+)?((?:\s+|\s*,\s*)\d+)?\s*$/i`
- `sage-lib/sage/commands/pfs/pfs.ts:148` — `/^\s*pfs\s*((?:s\d+\-\d+)|(?:q\d+))\s+(\d+)(?:\s+|\s*,\s*)(\d+)(?:\s+|\s*,\s*)(\d+)(?:\s+|\s*,\s*)(\d+)((?:\s+|\s*,\s*)\d+)?((?:\s+|\s*,\s*)\d+)?((?:\s+|\s*,\s*)\d+)?\s*$/i`
- `sage-lib/sage/commands/search/find.ts:63` — `findTester`
- `sage-lib/sage/commands/search/search.ts:98` — `searchTester`
- `sage-lib/sage/commands/spells.ts:212` — `/^\s*spells\s*(arcane|divine|occult|primal)\s*(\d+(?:\s*st|nd|rd|th)?|cantrips?)?(?:\s*by\s*(school))?\s*$/i`
- `sage-lib/sage/commands/spells.ts:213` — `/^\s*(\d+(?:\s*st|nd|rd|th)?)\s*(?:level)?\s*(arcane|divine|occult|primal)\s*spells(?:\s*by\s*(school))?\s*$/i`
- `sage-lib/sage/commands/spells.ts:214` — `/^\s*(arcane|divine|occult|primal)\s*(cantrips?)(?:\s*by\s*(school))?\s*$/i`
- `sage-lib/sage/commands/spells.ts:215` — `/^\s*(arcane|divine|occult|primal)\s*spells\s*(\d+(?:\s*st|nd|rd|th)?|cantrips?)?(?:\s*by\s*(school))?\s*$/i`
- `sage-lib/sage/commands/spells.ts:216` — `/^(?:\s*focus\s*spells\s*(.*?)|\s*(.*?)\s*focus\s*spells)$/i`
- `sage-lib/sage/commands/spells.ts:217` — `/^\s*spells\s*(\d+(?:\s*st|nd|rd|th)?|cantrips?)\s*(arcane|divine|occult|primal)(\s*(?:\-|\+|\||\&)\s*(?:arcane|divine|occult|primal))?(\s*(?:\-|\+|\||\&)\s*(?:arcane|divine|occult|primal))?(\s*(?:\-|\+|\||\&)\s*(?:arcane|divine|occult|primal))?\s*$/i`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:12` — `encounter|list`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:13` — `encounter|status`, `encounter|status|pin`, `encounter|status|unpin`, `encounter|status|unpin|all`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:14` — `encounter|create`, `create|encounter`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:15` — `encounter|delete`, `delete|encounter`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:16` — `encounter|add`
- `sage-lib/sage/commands/trackers/registerEncounter.ts:17` — `encounter|remove`
- `sage-lib/sage/commands/trackers/registerParty.ts:11` — `party|status`, `party|status|pin`, `party|status|unpin`, `party|status|unpin|all`
- `sage-lib/sage/commands/trackers/registerParty.ts:13` — `party|list`
- `sage-lib/sage/commands/trackers/registerParty.ts:14` — `party|loot`
- `sage-lib/sage/commands/trackers/registerParty.ts:15` — `party|create`, `create|party`
- `sage-lib/sage/commands/trackers/registerParty.ts:16` — `party|delete`, `delete|party`
- `sage-lib/sage/commands/trackers/registerParty.ts:17` — `party|add`
- `sage-lib/sage/commands/trackers/registerParty.ts:18` — `party|remove`
- `sage-lib/sage/commands/wealth.ts:34` — `/^((?:\s*[\-\+]?\s*\d+(?:,\d{3})*\s*[csgp]p)+)$/i`
- `sage-lib/sage/commands/weather.ts:198` — `weather`
- `sage-lib/sage/commands/weather.ts:199` — `weather|help`

### Interaction-driven (drivable today via `invoke("interactionCreate")`) — 44

- `gameSystems/p20/characterWealth.ts:203` — `character|wealth`, `starting|wealth`
- `gameSystems/p20/characterWealth.ts:204` — `p20-wealth-game`, `p20-wealth-level`
- `gameSystems/p20/dcs.ts:300` — `PF2E|DCs`, `SF2E|DCs`, `Finder|DCs`, `P20|DCs`
- `gameSystems/p20/dcs.ts:301` — `p20-dcs-game`, `p20-dcs-table`, `p20-dcs-level`, `p20-dcs-rank`, `p20-dcs-difficulty`, `p20-dcs-rarity`, `p20-dcs-reset`
- `gameSystems/p20/earnIncome.ts:497` — `pfs|income`
- `gameSystems/p20/earnIncome.ts:498` — `earn|income`, `income|earned`
- `gameSystems/p20/earnIncome.ts:499` — `/p20\|earnIncome\|(gameSystem|taskLevel|charLevel|proficiency|modifier|verboseToggle)\|\d{16,}/`
- `gameSystems/p20/earnIncome.ts:500` — `/p20\|earnIncome\|(rollCheck|rollAndClose)\|\d{16,}/`
- `gameSystems/p20/encounterBuilder.ts:648` — `encounter|builder`
- `gameSystems/p20/encounterBuilder.ts:649` — `/p20\|encounterBuilder\|\d{16,}\|\d{16,}\-\d{16,}\|(gameSystem|partyLevel|partySize|creature|simpleHazard|complexHazard|removeItem|verboseToggle)/`
- `gameSystems/p20/encounterBuilder.ts:650` — `/p20\|encounterBuilder\|\d{16,}\|\d{16,}\-\d{16,}\|resetForm/`
- `gameSystems/p20/encounterBuilder.ts:651` — `/p20\|encounterBuilder\|\d{16,}\|\d{16,}\-\d{16,}\|deleteForm/`
- `sage-lib/discord/prompts.ts:174` — `isPromptButton`
- `sage-lib/sage/commands/admin/channel.ts:215` — `channel`, `channel|help`
- `sage-lib/sage/commands/admin/game/index.ts:35` — `game|create`, `create|game`
- `sage-lib/sage/commands/admin/game/index.ts:36` — `game|details`, `Game Details`
- `sage-lib/sage/commands/admin/game/index.ts:37` — `game|update`, `update|game`
- `sage-lib/sage/commands/admin/game/index.ts:38` — `game|archive`, `archive|game`
- `sage-lib/sage/commands/admin/game/index.ts:39` — `game`, `game|help`, `gm`, `gm|help`, `player`, `player|help`
- `sage-lib/sage/commands/admin/GameCharacter/form/showCharForm.ts:180` — `isCharFormAction`
- `sage-lib/sage/commands/admin/GameCharacter/form/showCharImagesModal.ts:47` — `isCharImagesSubmit`
- `sage-lib/sage/commands/admin/GameCharacter/form/showCharNamesModal.ts:53` — `isCharNamesSubmit`
- `sage-lib/sage/commands/admin/GameCharacter/form/showCharStatsModal.ts:65` — `isCharStatsSubmit`
- `sage-lib/sage/commands/admin/macro.ts:61` — `createCustomIdRegExp(
		"selectOwnerType`, `selectOwnerPage`, `selectOwnerId`, `selectCategoryPage`, `selectCategory`, `selectMacroPage`, `selectMacro"
	)`
- `sage-lib/sage/commands/admin/macro.ts:73` — `createCustomIdRegExp(
		"rollMacro`, `showMacroArgs`, `rollMacroArgs`, `promptDeleteMacro`, `confirmDeleteMacro`, `cancelDeleteMacro`, `promptDeleteAll`, `confirmDeleteAll`, `cancelDeleteAll`, `showEditMacroModal`, `handleEditMacroModal`, `confirmEditMacro`, `cancelEditMacro`, `showNewMacroModal`, `handleNewMacroModal`, `confirmNewMacro`, `cancelNewMacro`, `showRollButtons`, `showEditButtons`, `showOtherButtons`, `resetControl"
	)`
- `sage-lib/sage/commands/admin/user/user.ts:163` — `user|details`, `User Details`
- `sage-lib/sage/commands/cal.ts:104` — `Finder|calendar`, `Finder|cal`
- `sage-lib/sage/commands/cal.ts:105` — `Finder|date`, `Finder|today`
- `sage-lib/sage/commands/deck.ts:702` — `/^(deck\|\d+\|(shuffleDeck|drawCard|seeHand|revealHand|seeSpread|revealSpread|discardSpread)\|[\w-]+\|\d+)$/`
- `sage-lib/sage/commands/deleteAfter.ts:31` — `Delete After`
- `sage-lib/sage/commands/dialogLookup.ts:258` — `Dialog Lookup`
- `sage-lib/sage/commands/e20.ts:498` — `sheetTester`
- `sage-lib/sage/commands/help.ts:35` — `help`
- `sage-lib/sage/commands/hephaistos.ts:608` — `sheetTester`
- `sage-lib/sage/commands/import.ts:78` — `import|essence20-pdf`, `import|essence20`, `import|e20`
- `sage-lib/sage/commands/import.ts:83` — `import|pathbuilder-2e`, `import|pathfinder2e`, `import|pf2e`, `import|starfinder2e`, `import|sf2e`
- `sage-lib/sage/commands/import.ts:88` — `import|starfinder1e`, `import|sf1e`
- `sage-lib/sage/commands/map/mapButtonHandler.ts:373` — `actionTester`
- `sage-lib/sage/commands/map/mapButtonHandler.ts:374` — `tokenSelectTester`
- `sage-lib/sage/commands/pathbuilder.ts:632` — `sheetTester`
- `sage-lib/sage/commands/slashDm.ts:25` — `dm`
- `sage-lib/sage/commands/trackers/encounter/eBtnStartStop.ts:26` — `isEncounterStartStopButton`
- `sage-lib/sage/commands/weather.ts:198` — `weather`
- `sage-lib/sage/model/utils/deleteButton.ts:185` — `messageDeleteButtonTester`

### Reaction-driven (drivable today via `invoke("messageReactionAdd" / "messageReactionRemove")`) — 3

- `sage-lib/sage/commands/dialog/processDelete.ts:120` — `isDelete`
- `sage-lib/sage/commands/dialog/processPin.ts:72` — `isPin`
- `sage-lib/sage/commands/dialogLookup.ts:259` — `isDialogLookup`
