import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getDefaultMockData } from "./defaultMockData.js";
import type { MockChannel, MockSpacebarData, MockMember, MockRole, MockServer, MockUser } from "./types.js";

export const DEFAULT_MOCK_DATA_PATH = "./config/spacebar-mock-data.json";

/**
 * Reads the mock data file (if it exists) and merges it over the always-present defaults.
 * Entries from the file win over default entries with the same id.
 * @param dataPath path to a `spacebar-mock-data.json` file; defaults to "./config/spacebar-mock-data.json"
 */
export function loadMockData(dataPath: string = DEFAULT_MOCK_DATA_PATH): MockSpacebarData {
	const defaults = getDefaultMockData();

	const absolutePath = resolve(dataPath);
	if (!existsSync(absolutePath)) {
		return defaults;
	}

	let fileData: MockSpacebarData;
	try {
		fileData = JSON.parse(readFileSync(absolutePath, "utf-8")) as MockSpacebarData;
	} catch (err) {
		throw new Error(`Failed to parse mock spacebar data at ${absolutePath}: ${err}`);
	}

	return mergeMockData(defaults, fileData);
}

function mergeMockData(defaults: MockSpacebarData, overrides: MockSpacebarData): MockSpacebarData {
	return {
		users: mergeUsers(defaults.users ?? [], overrides.users ?? []),
		servers: mergeServers(defaults.servers ?? [], overrides.servers ?? []),
	};
}

function mergeUsers(base: MockUser[], overrides: MockUser[]): MockUser[] {
	const merged = [...base];
	for (const user of overrides) {
		const index = merged.findIndex(existing => existing.id === user.id);
		if (index >= 0) {
			merged[index] = { ...merged[index], ...user };
		} else {
			merged.push(user);
		}
	}
	return merged;
}

function mergeServers(base: MockServer[], overrides: MockServer[]): MockServer[] {
	const merged = [...base];
	for (const server of overrides) {
		const index = merged.findIndex(existing => existing.id === server.id);
		if (index >= 0) {
			const existing = merged[index];
			merged[index] = {
				...existing,
				...server,
				channels: mergeChannels(existing.channels ?? [], server.channels ?? []),
				members: mergeMembers(existing.members ?? [], server.members ?? []),
				roles: mergeRoles(existing.roles ?? [], server.roles ?? []),
			};
		} else {
			merged.push(server);
		}
	}
	return merged;
}

function mergeChannels(base: MockChannel[], overrides: MockChannel[]): MockChannel[] {
	const merged = [...base];
	for (const channel of overrides) {
		const index = merged.findIndex(existing => existing.id === channel.id);
		if (index >= 0) {
			merged[index] = { ...merged[index], ...channel };
		} else {
			merged.push(channel);
		}
	}
	return merged;
}

function mergeMembers(base: MockMember[], overrides: MockMember[]): MockMember[] {
	const merged = [...base];
	for (const member of overrides) {
		const index = merged.findIndex(existing => existing.userId === member.userId);
		if (index >= 0) {
			merged[index] = { ...merged[index], ...member };
		} else {
			merged.push(member);
		}
	}
	return merged;
}

function mergeRoles(base: MockRole[], overrides: MockRole[]): MockRole[] {
	const merged = [...base];
	for (const role of overrides) {
		const index = merged.findIndex(existing => existing.id === role.id);
		if (index >= 0) {
			merged[index] = { ...merged[index], ...role };
		} else {
			merged.push(role);
		}
	}
	return merged;
}