import type { Optional } from "@rsc-utils/type-utils";
import { getBoolean } from "./getBoolean.js";
import { getIds } from "./getIds.js";

/*
the idea behind ghost was to listen to live events locally and see trace through the logic of "can we handle an event" while never actually replying to them.
we then decided to tack on the ability to duplicate some events from the ghost app for specifically targeted server/user events.
the approved server/user logic is the way that we leak events through to let the ghosting app actually reply.
this winds up with the discord seeing duplicate replies, but it allows us to do narrow focused testing of events with alternate code.
use case:
	we have a new dice engine or formatter.
	we can run in ghost mode using the live bot id but only for a specific user/server combo (ME).
	when i roll dice in that server, then the actual live bot will reply AS WELL AS the ghost server running locally.
	this let's me test an event (message post or slash command) down two paths of code at the same time.
	all other users and all other servers will never interact with the ghosting app.
	this is good for debugging and writing new code in sensitive areas (like dice/macros)
*/

/** the base ghostMode flag */
let ghostMode: boolean;

/**
 * @internal
 * Set the ghostMode flag to the given boolean or defaults to reading "ghostMode" from the env.
 */
export function setGhostMode(bool?: boolean): void {
	ghostMode = typeof(bool) === "boolean"
		? bool
		: getBoolean("ghostMode", true) === true;
}

// set the initial state
setGhostMode();

/** servers that ghosts are allowed to respond in */
const ghostServerIds = getIds("ghostServer", true);

/** users that ghosts are allowed to respond to */
const ghostUserIds = getIds("ghostUser", true);

type IdOrEntity = string | { id?:string; did?:string; };

/** returns true only if the approved list isn't empty and the id isn't nil and the id is in the list. */
function isApproved(approved: string[], id: Optional<string>): boolean {
	return approved.length && id ? approved.includes(id) : false;
}

/** returns true if the given entity is not in the given approved list: therefore we should GHOST the event. */
function isNotApproved(approved: string[], entity: Optional<IdOrEntity>): boolean {
	// no entity, no approved list, can't approve: GHOST
	if (!entity || !approved.length) return true;

	// test the id or ids
	if (typeof(entity) === "string") {
		// not approved entity id: GHOST
		if (!isApproved(approved, entity)) return true;
	}else {
		// not approved entity id: GHOST
		if (!isApproved(approved, entity.id) && !isApproved(approved, entity.did)) return true;
	}

	// we have a valid, approved entity
	return false;
}

/**
 * Tells the handlers whether or not to "ghost" an event.
 * To "ghost" an event is to accept it and test to see if we can process it, but then *NOT* process it.
 * This was added so that we could watch *LIVE* events come in through new code and try to debug points at which the code was locking up that didn't show in the logs ... all without breaking the currently functional and running build.
 * To "ghost" an event:
 *   1. "ghostMode" parses as true via parseBoolean (argv, env, or config)
 *   2. server id (guildId) *NOT* in "ghostServerIds"
 *   3. user id *NOT* in "ghostUserIds"
 * To "duplicate from ghost" an event:
 *   1. "ghostMode" parses as true via parseBoolean (argv, env, or config)
 *   2. server id (guildId) *IS* in "ghostServerIds"
 *   3. user id *IS* in "ghostUserIds"
 */
export function ghostEvent(server: Optional<IdOrEntity>, user: Optional<IdOrEntity>): boolean {
	// we only ghost when ghostMode is on
	if (!ghostMode) return false;

	// not approved server: GHOST
	if (isNotApproved(ghostServerIds, server)) return true;

	// not approved user: GHOST
	if (isNotApproved(ghostUserIds, user)) return true;

	// approved server and user: DUPLICATE
	return false;
}