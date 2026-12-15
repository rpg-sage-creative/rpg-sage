import type { MockStoatData } from "./types.js";

export const MOCK_BOT_ID = "01HK153X00SAGE000000000001";
export const MOCK_BOT_USERNAME = "MockSage";

export const MOCK_USER_ID = "01HK153X00SAGE000000000002";
export const MOCK_USERNAME = "MockStoatUser";

export const MOCK_SERVER_ID = "01HK153X00SAGE000000000003";
export const MOCK_SERVER_NAME = "Mock Stoat Server";

export const MOCK_ROLE_ID = "01HK153X00SAGE000000000004";
export const MOCK_ROLE_NAME = "MockStoatRole";

export const MOCK_CHANNEL_ID = "01HK153X00SAGE000000000005";
export const MOCK_CHANNEL_NAME = "MockStoatChannel";

/**
 * Mock data that always exists, regardless of what `stoat-mock-data.json` provides:
 * - user "@MockStoatUser"
 * - server "Mock Stoat Server" owned by @MockStoatUser, with role "@MockStoatRole"
 * - channel "#MockStoatChannel" with mock messages
 */
export function getDefaultMockData(): MockStoatData {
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
				],
			},
		],
	};
}