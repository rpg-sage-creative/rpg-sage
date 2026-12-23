import { afterEach, describe, expect, test } from "vitest";
import { getEndpoint } from "../build/index.js";

const injectedKeys = new Set<string>();

function injectArg(key: string, value: string): void {
	process.argv = process.argv.filter(arg => !arg.startsWith(`${key}=`));
	process.argv.push(`${key}=${value}`);
	injectedKeys.add(key);
}

afterEach(() => {
	process.argv = process.argv.filter(arg => ![...injectedKeys].some(key => arg.startsWith(`${key}=`)));
	injectedKeys.clear();
});

describe("getEndpoint", () => {

	test(`getEndpoint("nothing") === { secure:undefined, hostname:undefined, port:undefined, region:undefined, valid:false } when no keys resolve`, () => {
		expect(getEndpoint("nothing")).toStrictEqual({ secure:undefined, hostname:undefined, port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("map") resolves a full localhost endpoint from \`mapSecure="true"\`, \`mapHostname="localhost"\`, \`mapPort="8080"\``, () => {
		injectArg("mapSecure", "true");
		injectArg("mapHostname", "localhost");
		injectArg("mapPort", "8080");
		expect(getEndpoint("map")).toStrictEqual({ secure:true, hostname:"localhost", port:8080, region:undefined, valid:true });
	});

	test(`getEndpoint("api") with only \`apiHostname="localhost"\` yields valid:false because port is missing`, () => {
		injectArg("apiHostname", "localhost");
		expect(getEndpoint("api")).toStrictEqual({ secure:undefined, hostname:"localhost", port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("svc") resolves \`svcRegion="us-west-2"\` into the endpoint even when hostname/port are absent`, () => {
		injectArg("svcRegion", "us-west-2");
		expect(getEndpoint("svc")).toStrictEqual({ secure:undefined, hostname:undefined, port:undefined, region:"us-west-2", valid:false });
	});

	test(`DESIGN: the endpoint is cached on first use and immutable — a later \`svcHostname="localhost"\` pair cannot change the already-resolved svc endpoint; changing it means restarting with new config`, () => {
		injectArg("svcRegion", "us-west-2");
		const first = getEndpoint("svc");
		injectArg("svcHostname", "localhost");
		expect(getEndpoint("svc")).toBe(first);
	});

	test(`getEndpoint("host") accepts a dotted-IP hostname \`hostHostname="127.0.0.1"\``, () => {
		injectArg("hostHostname", "127.0.0.1");
		expect(getEndpoint("host")).toStrictEqual({ secure:undefined, hostname:"127.0.0.1", port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("cdn") accepts a domain hostname \`cdnHostname="assets.example.com"\``, () => {
		injectArg("cdnHostname", "assets.example.com");
		expect(getEndpoint("cdn")).toStrictEqual({ secure:undefined, hostname:"assets.example.com", port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("fn") accepts an AWS lambda-url hostname \`fnHostname="abc.lambda-url.us-west-2.on.aws"\``, () => {
		injectArg("fnHostname", "abc.lambda-url.us-west-2.on.aws");
		expect(getEndpoint("fn")).toStrictEqual({ secure:undefined, hostname:"abc.lambda-url.us-west-2.on.aws", port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("pdf") accepts a docker-compose service-name hostname \`pdfHostname="pdf"\``, () => {
		injectArg("pdfHostname", "pdf");
		expect(getEndpoint("pdf")).toStrictEqual({ secure:undefined, hostname:"pdf", port:undefined, region:undefined, valid:false });
	});

	test(`getEndpoint("relay") accepts a hyphenated docker-compose service-name hostname with port, yielding valid:true`, () => {
		injectArg("relayHostname", "pixels-relay-server");
		injectArg("relayPort", "3003");
		expect(getEndpoint("relay")).toStrictEqual({ secure:undefined, hostname:"pixels-relay-server", port:3003, region:undefined, valid:true });
	});

	test(`getEndpoint("bad") rejects a malformed IPv4 hostname \`badHostname="999.1.1.1"\` — octets must be 0-255`, () => {
		injectArg("badHostname", "999.1.1.1");
		expect(getEndpoint("bad")).toStrictEqual({ secure:undefined, hostname:undefined, port:undefined, region:undefined, valid:false });
	});

	test(`QUIRK: getEndpoint lowercases the server for env-key lookup but caches under the original case — getEndpoint("Bot") and getEndpoint("bot") are separate cache entries`, () => {
		injectArg("botHostname", "localhost");
		injectArg("botPort", "3010");
		const upper = getEndpoint("Bot");
		const lower = getEndpoint("bot");
		expect(upper).not.toBe(lower);
		expect(upper.hostname).toBe("localhost");
		expect(lower.port).toBe(3010);
	});

});
