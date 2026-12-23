import type { AwsRegion } from "@rsc-utils/aws-utils";
import { parseBoolean, type Optional } from "@rsc-utils/type-utils";
import { HostRegExp } from "@rsc-utils/url-utils";
import { getAwsRegion } from "./getAwsRegion.js";
import { getFromProcessSafely } from "./getFromProcess.js";
import { getPort } from "./getPort.js";
import type { EnvValidatorArg } from "./types.js";

export type AppServerEndpoint = {
	secure: boolean;
	hostname: string;
	port: number;

	region?: AwsRegion;
	/** does this endpoint have a hostname and port */
	valid: boolean;
};

const _endpoints: Record<string, Partial<AppServerEndpoint>> = { };

/**
 * Uses getFromProcessSafely to build an endpoint from multiple keys.
 * Cached on first access and immutable until application restart.
 */
export function getEndpoint(server: string): Partial<AppServerEndpoint> {
	if (!_endpoints[server]) {
		const booleanValidator = (value: Optional<EnvValidatorArg>): value is boolean | `${boolean}` => {
			return parseBoolean(value) !== undefined;
		};
		const hostnameValidator = (value: Optional<EnvValidatorArg>): value is string => {
			const stringValue = String(value);
			// test docker hostnames
			if (/^[a-z][a-z0-9-]*$/.test(stringValue)) return true;
			// validate that the stringValue is an anchored HostRegExp
			const match = HostRegExp.exec(stringValue);
			return match?.index === 0 && match[0].length === stringValue.length;
		};

		const serverLower = server.toLowerCase();

		const region = getAwsRegion(`${serverLower}Region`);
		const secure = parseBoolean(getFromProcessSafely(booleanValidator, `${serverLower}Secure`));
		const hostname = getFromProcessSafely<string>(hostnameValidator, `${serverLower}Hostname`);
		const port = getPort(server, true);

		const valid = hostname && port ? true : false;

		const endpoint = { secure, hostname, port, region, valid };
		_endpoints[server] = endpoint;
	}
	return _endpoints[server];
}