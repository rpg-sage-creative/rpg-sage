import { DynamoDB } from "@aws-sdk/client-dynamodb";
import { tagLiterals } from "@rsc-tools/dev-scripts";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { DdbRepo, type DdbTable } from "../../build/index.js";
import { getJsonObjects } from "./data.js";

async function pause(ms: number) { return new Promise(res => setTimeout(res, ms)); }

/*

400 KB max json size in DDB

*/


let _ddbRepo: DdbRepo | undefined;

let _ddbRepoPromise: Promise<DdbRepo> | undefined;

// the container may still be starting when vitest connects — wait for it, but fail loudly instead of hanging forever
const ConnectionAttempts = 40;

async function initDdbRepo() {
	if (_ddbRepo) return _ddbRepo;
	if (_ddbRepoPromise) return _ddbRepoPromise;
	return _ddbRepoPromise = (async () => {
		const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig);

		for (let attempt = 0; attempt < ConnectionAttempts; attempt++) {
			// pause a split second
			await pause(250);
			// try to list tables
			if (await ddbRepo.testConnection()) {
				_ddbRepo = ddbRepo;
				return ddbRepo;
			}
		}

		throw new Error(`DynamoDB Local never answered ListTables at ${DdbRepo.DdbClientConfig.endpoint} — start the ddb container`);
	})();
}

async function initDdbTable(objectType: string) {
	const ddbRepo = await initDdbRepo();
	return ddbRepo.for(objectType);
}

/** @type {number | undefined} */
let timeout = undefined; // default
// timeout = 10 * 1000; // 10 seconds

// let the container finish starting
beforeAll(initDdbRepo);

describe("aws", () => {
	describe("ddb", () => {
		describe("DdbRepo", () => {

			const objectTypes = ["Bot", "Game", "Server"];
			const jsonObjects = getJsonObjects(...objectTypes);
			const idKeys = jsonObjects.map(({ id, objectType }) => ({ id, objectType }));
			const getDdbTable = (objectType: string) => initDdbTable(objectType);

			// TYPING GAP: the no-arg overloads of ensure/drop are @internal, so stripInternal drops them
			// from the emitted .d.ts — only the `returnOutput: true` form remains typed. The runtime still
			// accepts both forms; tests cast to reach the boolean form.
			const ensure = (ddbTable: DdbTable) => (ddbTable.ensure as unknown as () => Promise<boolean>)();
			const drop = (ddbTable: DdbTable) => (ddbTable.drop as unknown as () => Promise<boolean>)();

			describe(`constructor options (pure, no network)`, () => {

				test(`defaults to the static batch limits`, () => {
					const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig);
					expect(ddbRepo.batchGetMaxItemCount).toBe(DdbRepo.BatchGetMaxItemCount);
					expect(ddbRepo.batchPutMaxItemCount).toBe(DdbRepo.BatchPutMaxItemCount);
				});

				test(`batchGetMaxItemCount clamps negatives to 0, caps at the static max, and passes valid values through`, () => {
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchGetMaxItemCount:-5 }).batchGetMaxItemCount).toBe(0);
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchGetMaxItemCount:500 }).batchGetMaxItemCount).toBe(DdbRepo.BatchGetMaxItemCount);
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchGetMaxItemCount:10 }).batchGetMaxItemCount).toBe(10);
				});

				test(`batchPutMaxItemCount clamps negatives to 0, caps at the static max, and passes valid values through`, () => {
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchPutMaxItemCount:-5 }).batchPutMaxItemCount).toBe(0);
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchPutMaxItemCount:999 }).batchPutMaxItemCount).toBe(DdbRepo.BatchPutMaxItemCount);
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchPutMaxItemCount:10 }).batchPutMaxItemCount).toBe(10);
				});

				test(`QUIRK: NaN sails through the clamp — Math.max(0, Math.min(NaN, max)) is NaN`, () => {
					expect(new DdbRepo(DdbRepo.DdbClientConfig, { batchGetMaxItemCount:NaN }).batchGetMaxItemCount).toBeNaN();
				});

			});

			describe(`statics (pure, no network)`, () => {

				test(`TableNameParser lowercases and pluralizes`, () => {
					expect(DdbRepo.TableNameParser("Character")).toBe("characters");
					expect(DdbRepo.TableNameParser("Game")).toBe("games");
				});

				test(`getCreateTableInput pins the RPG Sage table shape`, () => {
					expect(DdbRepo.getCreateTableInput("characters")).toStrictEqual({
						TableName:"characters",
						AttributeDefinitions:[
							{ AttributeName:"objectType", AttributeType:"S" },
							{ AttributeName:"id", AttributeType:"S" },
						],
						KeySchema:[
							{ AttributeName:"objectType", KeyType:"HASH" },
							{ AttributeName:"id", KeyType:"RANGE" },
						],
						ProvisionedThroughput:{ ReadCapacityUnits:1, WriteCapacityUnits:1 },
						BillingMode:"PAY_PER_REQUEST",
						StreamSpecification:{ StreamEnabled:false },
					});
				});

				test(`getUpdateTimeToLiveInput pins expireTs enabled`, () => {
					expect(DdbRepo.getUpdateTimeToLiveInput("characters")).toStrictEqual({
						TableName:"characters",
						TimeToLiveSpecification:{ AttributeName:"expireTs", Enabled:true },
					});
				});

				test(`getClient builds one DynamoDB client lazily and destroy() drops the cached ref`, () => {
					const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig);
					const client = ddbRepo.getClient();
					expect(client).toBeInstanceOf(DynamoDB);
					expect(ddbRepo.getClient()).toBe(client); // cached — no second client, no connection attempt
					ddbRepo.destroy();
					expect(ddbRepo.getClient()).not.toBe(client); // recreated on demand
				});

				test(`for(objectType) binds a DdbTable through the tableNameParser`, () => {
					const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig);
					expect(ddbRepo.for("Character").tableName).toBe("characters");
				});

			});

			describe(`Create Test Tables`, () => {
				test(JSON.stringify(objectTypes), async () => {
					for (const objectType of objectTypes) {
						const ddbTable = await getDdbTable(objectType);
						expect(await ensure(ddbTable)).toBeDefined();
					}
				}, timeout);
			});

			describe(`Batch Item Commands`, () => {

				const expectedGetNoneResults = {
					batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchGetMaxItemCount),
					errorCount: 0,
					items: jsonObjects.map(() => undefined)
				};

				const expectedSaveAllResults = {
					batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchPutMaxItemCount),
					errorCount: 0,
					unprocessed: [],
					success: true,
					partial: false
				};

				const expectedGetAllResults = {
					batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchGetMaxItemCount),
					errorCount: 0,
					items: jsonObjects
				};

				const expectedGetAllResultsReversed = {
					batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchGetMaxItemCount),
					errorCount: 0,
					items: jsonObjects.slice().reverse()
				};

				const expectedDeleteAllResults = {
					batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchPutMaxItemCount),
					errorCount: 0,
					unprocessed: [],
					success: true,
					partial: false
				};

				test(tagLiterals`ddbRepo.save(...) --> ${expectedSaveAllResults}`, async () => {
					const ddbRepo = await initDdbRepo();
					// show they aren't there
					expect(await ddbRepo.get(idKeys)).toStrictEqual(expectedGetNoneResults);
					// save them
					expect(await ddbRepo.save(jsonObjects)).toStrictEqual(expectedSaveAllResults);
					// show they are there
					expect(await ddbRepo.get(idKeys)).toStrictEqual(expectedGetAllResults);
				}, timeout);

				test(`ddbRepo.get(...)`, async () => {
					const ddbRepo = await initDdbRepo();
					// reverse list and fetch
					const reversedKeys = idKeys.slice().reverse();
					// show the results are ordered as the keys
					expect(await ddbRepo.get(reversedKeys)).toStrictEqual(expectedGetAllResultsReversed);
				}, timeout);

				test(tagLiterals`DdbRepo.delete(...) --> ${expectedDeleteAllResults}`, async () => {
					const ddbRepo = await initDdbRepo();
					// show they are there
					expect(await ddbRepo.get(jsonObjects)).toStrictEqual(expectedGetAllResults);
					// delete them
					expect(await ddbRepo.delete(jsonObjects)).toStrictEqual(expectedDeleteAllResults);
					// show they aren't there
					expect(await ddbRepo.get(idKeys)).toStrictEqual(expectedGetNoneResults);
				}, timeout);

			});

			describe(`Drop Test Tables`, () => {
				test(JSON.stringify(objectTypes), async () => {
					for (const objectType of objectTypes) {
						const ddbTable = await getDdbTable(objectType);
						expect(await drop(ddbTable)).toBe(true);
					}
				}, timeout);
			});

		});
	});
});

afterAll(async () => {
	_ddbRepo?.destroy();
});