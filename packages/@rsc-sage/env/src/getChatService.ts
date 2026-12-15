/**
 * In the future, RPG Sage will likely be able to connect to more chat services than just Discord.
 * We are going to want to share as much code as we can, but also need to branch for features that aren't in all services.
 * A single running instance will connect to a single Service.
 * This will tell the code us what the currently running instance is connected to.
 */
export function getChatService(): "discord" | "fluxer" | "spacebar" {
	return "discord";
}