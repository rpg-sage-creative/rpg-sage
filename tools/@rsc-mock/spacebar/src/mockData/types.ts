/**
 * A user in the mock world.
 */
export type MockUser = {
	id: string;
	username: string;
	/** shown as the user's display name (discord.js `global_name`); defaults to username */
	displayName?: string;
};

/**
 * A role in a mock server.
 */
export type MockRole = {
	id: string;
	name: string;
};

/**
 * A member of a mock server.
 */
export type MockMember = {
	/** the id of a user in `users[]` */
	userId: string;
	/** ids of roles (from the server's `roles[]`) that this member has */
	roles?: string[];
	nick?: string;
};

/**
 * A message that pre-exists in a mock channel.
 */
export type MockMessage = {
	content: string;
	/** the id of a user in `users[]`; defaults to @MockSpacebarUser */
	authorId?: string;
};

/**
 * A channel in a mock server. Threads are channels with `type: "thread"` and a `parentChannelId`.
 */
export type MockChannel = {
	id: string;
	name: string;
	/** defaults to "text" */
	type?: "text" | "thread";
	/** required for threads: the id of the parent text channel */
	parentChannelId?: string;
	messages?: MockMessage[];
};

/**
 * A server (guild) in the mock world.
 */
export type MockServer = {
	id: string;
	name: string;
	/** the id of a user in `users[]` who owns this server; defaults to @MockSpacebarUser */
	ownerId?: string;
	channels?: MockChannel[];
	members?: MockMember[];
	roles?: MockRole[];
};

/**
 * The shape of `spacebar-mock-data.json`. Defaults are always provided on top of whatever this file contains.
 */
export type MockSpacebarData = {
	users?: MockUser[];
	servers?: MockServer[];
};