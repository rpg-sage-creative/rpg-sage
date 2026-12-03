import { isUrl, type VALID_URL } from "@rsc-utils/url-utils";
import { isAwsRegion, type AwsRegion } from "../AwsRegion.js";

export type DdbClientConfig = {
	/** "ddbAccessKeyId":"" */
	accessKeyId: string;
	/** "ddbEndpoint":"" */
	endpoint: VALID_URL;
	/** "ddbRegion":"" */
	region: AwsRegion;
	/** "ddbSecretAccessKey":"" */
	secretAccessKey: string;
};

export const LocalContainerDdbClientConfig: DdbClientConfig = {
	accessKeyId: "ACCESSKEYID",
	endpoint: "http://localhost:8000" as VALID_URL,
	region: "local" as AwsRegion,
	secretAccessKey: "SECRETACCESSKEY",
};
Object.freeze(LocalContainerDdbClientConfig);

export function isDdbClientConfig(config: unknown): config is DdbClientConfig {
	if (config === LocalContainerDdbClientConfig) return true;
	return typeof(config) === "object" && config !== null
		&& "accessKeyId" in config && typeof(config.accessKeyId) === "string"
		&& "endpoint" in config && isUrl(config.endpoint)
		&& "region" in config && isAwsRegion(config.region)
		&& "secretAccessKey" in config && typeof(config.secretAccessKey) === "string"
		;
}