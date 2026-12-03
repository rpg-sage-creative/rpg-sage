import { DiscordSnowflake } from "@sapphire/snowflake";
// importing id-utils/generateSnowflake creates a circular reference

/** The fixture shape used by the DdbRepo/DdbTable integration tests. */
export type TestItem = {
	/** Snowflake — the cast is honest: DiscordSnowflake output always parses as a bigint. */
	id: `${bigint}`;
	objectType: string;
	name: string;
	bigintValue: bigint;
	trueValue: boolean;
	falseValue: boolean;
	dateValue: Date;
	emptyStringValue: string;
	nullValue: null;
	numberValue: number;
	stringValue: string;
	zeroValue: number;
	archivedTs?: number;
	channels?: Record<string, object>;
	relatedIds?: string[];
	users?: { id:string; }[];
};

let channelIndex = 0;
const _channelIds = ["ic-channel", "ooc-channel", "gm-channel", "dice-channel", "misc-channel"];
let userIndex = 0;
const _userIds = ["fighter-id", "rogue-id", "wizard-id"];
function addChannelsAndUsers(objectType: string) {
	if (objectType !== "Game") return undefined;
	const channelIds = _channelIds.slice(channelIndex, channelIndex + 2);
	channelIndex++;
	if (channelIndex === _channelIds.length) channelIndex = 0;
	const userId = _userIds[userIndex];
	userIndex++;
	if (userIndex === _userIds.length) userIndex = 0;
	return {
		channels: channelIds.reduce((out, channelId) => { out[channelId] = {}; return out; }, {} as Record<string, object>),
		relatedIds: [userId].concat(channelIds),
		users: [{ id:userId }],
	};
}

export function getJsonObjects(...objectTypes: string[]): TestItem[] {
	const jsonObjects: TestItem[] = [];

	const itemCount = 50;
	for (let i = 0; i < itemCount; i++) {
		for (const objectType of objectTypes) {
			// instead of importing id-utils/generateSnowflake
			const id = DiscordSnowflake.generate().toString() as `${bigint}`;
			const item: TestItem = {
				name: `Random ${objectType}: ${id}`,
				id,
				objectType,
				...addChannelsAndUsers(objectType),

				// throw in some other values for funsies
				bigintValue: 1234567890n,
				trueValue: true,
				falseValue: false,
				dateValue: new Date(),
				emptyStringValue: "",
				nullValue: null,
				numberValue: 1234567890,
				stringValue: "non-empty string",
				zeroValue: 0,
			};
			// toStrictEqual complains about keys missing vs keys with undefined
			// serializing the data removes keys with undefined values
			if (i === 0) item.archivedTs = Date.now();
			jsonObjects.push(item);
		}
	}

	return jsonObjects;
}
