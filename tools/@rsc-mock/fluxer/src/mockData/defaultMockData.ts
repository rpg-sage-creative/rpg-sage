import type { MockFluxerData } from "./types.js";

export const MOCK_BOT_ID = "9000000000000000001";
export const MOCK_BOT_USERNAME = "MockSage";

export const MOCK_USER_ID = "1000000000000000001";
export const MOCK_USERNAME = "MockFluxerUser";

export const MOCK_SERVER_ID = "2000000000000000001";
export const MOCK_SERVER_NAME = "Mock Fluxer Server";

export const MOCK_ROLE_ID = "3000000000000000001";
export const MOCK_ROLE_NAME = "MockFluxerRole";

export const MOCK_CHANNEL_ID = "4000000000000000001";
export const MOCK_CHANNEL_NAME = "MockFluxerChannel";

export const MOCK_THREAD_ID = "5000000000000000001";
export const MOCK_THREAD_NAME = "MockFluxerThread";

/**
 * Mock data that always exists, regardless of what `fluxer-mock-data.json` provides:
 * - user "@MockFluxerUser"
 * - server "Mock Fluxer Server" owned by @MockFluxerUser, with role "@MockFluxerRole"
 * - channel "#MockFluxerChannel" with thread "#MockFluxerThread", each with mock messages
 */
export function getDefaultMockData(): MockFluxerData {
	return {
		users: [
			{ id: MOCK_USER_ID, username: MOCK_USERNAME },
		],
		servers: [
			{
				id: MOCK_SERVER_ID,
				name: MOCK_SERVER_NAME,
				ownerId: MOCK_USER_ID,
				roles: [
					{ id: MOCK_ROLE_ID, name: MOCK_ROLE_NAME },
				],
				members: [
					{ userId: MOCK_USER_ID, roles: [MOCK_ROLE_ID] },
				],
				channels: [
					{
						id: MOCK_CHANNEL_ID,
						name: MOCK_CHANNEL_NAME,
						messages: [
							{ content: `Welcome to #${MOCK_CHANNEL_NAME}!`, authorId: MOCK_USER_ID },
							{ content: "This is a mock message for unit tests.", authorId: MOCK_USER_ID },
						],
					},
					{
						id: MOCK_THREAD_ID,
						name: MOCK_THREAD_NAME,
						type: "thread",
						parentChannelId: MOCK_CHANNEL_ID,
						messages: [
							{ content: `This is a mock thread message in #${MOCK_THREAD_NAME}.`, authorId: MOCK_USER_ID },
						],
					},
				],
			},
		],
	};
}