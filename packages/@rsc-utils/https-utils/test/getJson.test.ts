import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tagLiterals } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { beforeAll, describe, expect, test } from "vitest";
import { getJson } from "../build/index.js";

let online = false;

beforeAll(async () => {
	online = await hasInternet();
});

describe("https", () => {
	describe("getJson", () => {

		const urlOne = "https://code.rpgsage.app/test/json/some.json";
		test(tagLiterals`getJson(${urlOne})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const json = await getJson(urlOne, { logPercent:true });
			expect(Array.isArray(json)).toBe(true);
		});

		// const urlTwo = "https://pathbuilder2e.com/json.php?id=310526";
		// test(tagLiterals`getJson(${urlTwo})`, async () => {
		// 	const json = await getJson(urlTwo);
		// 	expect(json?.success).toBe(true);
		// });

		const urlSF1e = "https://hephaistos.online/query";
		const dataSF1e = {"query":`{\n\tcharacters(readOnlyPermalinkId: "213430835") {\n\t\tjson\n\t}\n}`};
		test(tagLiterals`getJson(${urlSF1e}, ${dataSF1e})`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const graphQlJson = await getJson(urlSF1e, { postData:dataSF1e, logPercent:true });
			expect(graphQlJson).toBeDefined();
			// const { data:{ characters:{ 0:{ json:raw } } } } = graphQlJson;
			// console.log({raw});
			// const json = JSON.parse(raw);
			// console.log({json});
		});

		// const urlSF2e = "https://sf2e.hephaistos.online/query";
		// const dataSF2e = {"query":`{\n\tcharacters(readOnlyPermalinkId: "01K95X1TWSA8WY5RFW5YQK1350") {\n\t\tjson\n\t}\n}`};
		// test(tagLiterals`getJson(${urlSF2e}, ${dataSF2e})`, async () => {
		// 	const graphQlJson = await getJson(urlSF2e, { postData:dataSF2e });
		// 	expect(graphQlJson).toBeDefined();
		// 	const { data:{ characters:{ 0:{ json:raw } } } } = graphQlJson;
		// 	console.log({raw});
		// 	const json = JSON.parse(raw);
		// 	console.log({json});
		// });

		describe("retries", () => {

			test("the retries option flows through getText into getBuffer", async () => {
				let requests = 0;
				const server = createServer((req, res) => {
					requests++;
					if (requests === 1) {
						req.destroy(); // a transient transport failure
						return;
					}
					res.writeHead(200, { "Content-Type":"application/json" });
					res.end(JSON.stringify({ success:true }));
				});
				server.listen(0);
				const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/x`;
				try {
					const json = await getJson<any>(url, { retries:{ max:1 } });
					expect(json.success).toBe(true);
					expect(requests).toBe(2);
				}finally {
					await new Promise<void>(resolve => server.close(() => resolve()));
				}
			});

		});
	});
});
