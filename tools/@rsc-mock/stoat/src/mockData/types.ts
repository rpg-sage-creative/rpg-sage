/**
 * A user in the mock world.
 */
export type MockUser = {
	id: string;
	username: string;
	/** shown as the user's display name (stoat `display_name`); defaults to username */
	displayName?: string;
};

/**
 * A role in a mock server.
 */
export type MockRole = {
	id: string;
	name: string;
	/** permission bits allowed for this role (stoat `permissions.a`); defaults to every safe permission */
	permissions?: number;
	/** role colour (stoat `colour`), e.g. "#ff0000" */
	colour?: string;
	/** whether this role is shown separately in the member list (stoat `hoist`) */
	hoist?: boolean;
	/** role priority — smaller values are higher ranking (stoat `rank`) */
	rank?: number;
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
	/** the id of a user in `users[]`; defaults to @MockStoatUser */
	authorId?: string;
};

/**
 * A channel in a mock server. Stoat has no threads — DMs are created through `user.openDM()` instead of mock data.
 */
export type MockChannel = {
	id: string;
	name: string;
	messages?: MockMessage[];
};

/**
 * A server in the mock world.
 */
export type MockServer = {
	id: string;
	name: string;
	/** the id of a user in `users[]` who owns this server; defaults to @MockStoatUser */
	ownerId?: string;
	channels?: MockChannel[];
	members?: MockMember[];
	roles?: MockRole[];
};

/**
 * The shape of `stoat-mock-data.json`. Defaults are always provided on top of whatever this file contains.
 */
export type MockStoatData = {
	users?: MockUser[];
	servers?: MockServer[];
};