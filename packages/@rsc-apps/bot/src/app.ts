import { DiscordCache } from "@rsc-chat/discord-utils";
import { ActiveBot, registerAndLoadPf2eData, registerCommandHandlers, registerPromptHandler } from "@rsc-sage/core";
import { DataTable } from "@rsc-sage/data";
import { getCodeName, getDataRoot, getEndpoint, getPort, getSageId, getSnsClientConfig } from "@rsc-sage/env";
import { ImageCacher, PdfCacher } from "@rsc-utils/cache-utils";
import { captureProcessExit, Logger } from "@rsc-utils/logger-utils";
import { RenderableMap } from "@rsc-sage/map";

captureProcessExit();

const clientConfig = getSnsClientConfig();
if (clientConfig) {
	const subject = `RPG Sage (${getCodeName()}) Logger - {level}`;
	Logger.init({ sns:{ clientConfig, subject } });
}

DiscordCache.setSageId(getSageId());
PdfCacher.globalCachePath = getDataRoot("cache", "pdf");
ImageCacher.globalCachePath = getDataRoot("cache", "image");

const services = {
	"Map": RenderableMap,
	"Pdf": PdfCacher,
};

/*
	By default, maps and pdfs are processed in Sage's primary thread.
	We can run them in separate processes using pm2 and services.config.cjs.
	The --spawnServices flag tells Sage to run those services as child processes of Sage to simplify starting/stopping for testing.
	They are now spawned as child processes, making them behave closer to stable (where they are completely separate apps).
*/
const spawnServices = process.argv.includes("--spawnServices");
const MaxServiceRestarts = 3; // a service child process that dies is restarted up to this many times

Object.entries(services).forEach(([ serviceName, service ]) => {
	// Whether we spawn the services or not, we need to set the endpoints
	service.setEndpoint(getEndpoint(serviceName));

	if (spawnServices) {
		service.startServer(getPort(serviceName), spawnServices, MaxServiceRestarts);
	}
});

const bot = await ActiveBot.prepBot()
	.catch(err => Logger.instance.error(err));
if (!bot) {
	process.exit(1);
}

//setSageDialogWebhookName()
//setTestBotId();

registerCommandHandlers();
registerPromptHandler();

await registerAndLoadPf2eData();

await DataTable
	.initialize()
	.populate();

ActiveBot.load(bot);

/*
wtf was this for ?
// function configureCommands(bot: Bot): void {
// 	globalCommands(bot);
// 	guildCommands(bot);
// }

// function globalCommands(bot: Bot): void {
// 	const url = `https://discord.com/api/v8/applications/${bot.id}/commands`;
// }

// function guildCommands(bot: Bot): void {
// 	const serverDid = Server.HomeServerDid;
// 	const url = `https://discord.com/api/v8/applications/${bot.id}/guilds/${serverDid}/commands/permissions`;
// }
*/

