import type { Channel, User } from "stoat.js";
import type { Channel as APIChannel } from "stoat-api";
import type { MockStoatClient } from "../MockStoatClient.js";
import { generateId } from "./messages.js";

/** Patches client.users.fetch so it resolves from the cache or creates a user, never via REST. */
export function patchUsersFetch(client: MockStoatClient): void {
	client.users.fetch = (async (id: string) => {
		const existing = client.users.get(id);
		if (existing) {
			return existing;
		}

		const user = client.users.getOrCreate(id, {
			_id: id,
			username: `MockUser${id}`,
			discriminator: "0000",
			online: true,
			relationship: "None",
		});
		patchUserOpenDM(client, user);
		return user;
	}) as typeof client.users.fetch;
}

/** Patches User.openDM so DMs are created in-memory, never via REST. */
export function patchUserOpenDM(client: MockStoatClient, user: User): void {
	user.openDM = (async () => getOrCreateDmChannel(client, user)) as typeof user.openDM;
}

function getOrCreateDmChannel(client: MockStoatClient, user: User): Channel {
	for (const channel of client.channels.values()) {
		if (channel.type === "DirectMessage" && channel.recipient?.id === user.id) {
			return channel;
		}
	}

	const botUser = client.user;
	if (!botUser) {
		throw new Error("MockStoatClient has no bot user");
	}

	const id = generateId();
	const data: APIChannel = {
		_id: id,
		channel_type: "DirectMessage",
		active: true,
		recipients: [botUser.id, user.id],
	};
	return client.channels.getOrCreate(id, data);
}