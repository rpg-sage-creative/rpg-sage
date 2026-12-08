import { tagLiterals } from "@rsc-tools/dev-scripts";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { DdbRepo, DdbTable, type RepoId } from "../../build/index.js";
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

// TYPING GAP: the no-arg overloads of ensure/drop are @internal, so stripInternal drops them from
// the emitted .d.ts — only the `returnOutput: true` form remains typed. The runtime still accepts
// both forms; tests cast to reach the boolean form.
const ensure = (ddbTable: DdbTable) => (ddbTable.ensure as unknown as () => Promise<boolean>)();
const drop = (ddbTable: DdbTable) => (ddbTable.drop as unknown as () => Promise<boolean>)();

/** @type {number | undefined} */
let timeout = undefined; // default
// timeout = 10 * 1000; // 10 seconds

// let the container finish starting
beforeAll(initDdbRepo);

describe("aws", () => {
	describe("ddb", () => {

		describe("DdbTable // constructor (pure, no network)", () => {

			test(`tableName comes from the repo's default tableNameParser`, () => {
				const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig);
				expect(new DdbTable(ddbRepo, "Character").tableName).toBe("characters");
			});

			test(`a custom tableNameParser option drives tableName`, () => {
				const ddbRepo = new DdbRepo(DdbRepo.DdbClientConfig, { tableNameParser:objectType => objectType.toUpperCase() });
				expect(new DdbTable(ddbRepo, "Character").tableName).toBe("CHARACTER");
			});

		});

		describe("DdbTable // Single Item Commands", () => {

			//#region variables

			const objectType = "Character";
			const jsonObjects = getJsonObjects(objectType);
			const getDdbTable = () => initDdbTable(objectType);

			//#endregion

			test(`ddbTable.ensure()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await ensure(ddbTable)).toBe(true);
			}, timeout);

			test(`ddbTable.save(item): [new] (${jsonObjects.length} items`, async() => {
				const ddbTable = await getDdbTable();
				for (const json of jsonObjects) {
					// initial json get/save/get
					expect(await ddbTable.get(json.id)).toBeUndefined();
					expect(await ddbTable.save(json)).toBe(true);
					expect(await ddbTable.get(json.id)).toStrictEqual(json);
				}
			}, timeout);

			test(`ddbTable.save(item): [update] (${jsonObjects.length} items)`, async() => {
				const ddbTable = await getDdbTable();
				for (const json of jsonObjects) {

					// alter the object and make sure it doesn't match the ddbTable
					const objectTypeTwo = (json.objectType ?? "None").split("").reverse().join("");
					const clone = { ...json, objectTypeTwo };

					// confirm clone id matches
					expect(json.id).toBe(clone.id);

					// confirm clone object is different
					expect(json).not.toStrictEqual(clone);
					expect(await ddbTable.get(clone.id)).not.toStrictEqual(clone);

					// save the clone successfully
					expect(await ddbTable.save(clone)).toBe(true);

					// refetch the clone and make sure it doesn't match original
					const fetched = await ddbTable.get(json.id);
					expect(fetched).toStrictEqual(clone);
					expect(fetched).not.toStrictEqual(json);
				};
			}, timeout);

			test(`ddbTable.delete(id) (${jsonObjects.length} items)`, async() => {
				const ddbTable = await getDdbTable();
				for (const json of jsonObjects) {
					// delete and confirm
					expect(await ddbTable.delete(json.id)).toBe(true);
					expect(await ddbTable.get(json.id)).toBeUndefined();
				};
			}, timeout);

			test(`ddbTable.drop()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await drop(ddbTable)).toBe(true);
			}, timeout);

		});

		describe("DdbTable // Batch Commands", () => {

			//#region variables

			const objectType = "Message";
			const jsonObjects = getJsonObjects(objectType);
			const ids: RepoId[] = jsonObjects.map(({ id }) => id);
			const getDdbTable = () => initDdbTable(objectType);

			const expectedGetNoneResults = jsonObjects.map(() => undefined);

			const expectedSaveAllResults = {
				batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchPutMaxItemCount),
				errorCount: 0,
				unprocessed: [],
				success: true,
				partial: false
			};

			const expectedGetAllResults = jsonObjects;

			const expectedGetAllResultsReversed = jsonObjects.slice().reverse();

			const expectedDeleteAllResults = {
				batchCount: Math.ceil(jsonObjects.length / DdbRepo.BatchPutMaxItemCount),
				errorCount: 0,
				unprocessed: [],
				success: true,
				partial: false
			};

			//#endregion

			test(`ddbTable.ensure()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await ensure(ddbTable)).toBe(true);
			}, timeout);

			test(tagLiterals`ddbTable.save(...) --> ${expectedSaveAllResults}`, async () => {
				const ddbTable = await getDdbTable();
				// show they aren't there
				expect(await ddbTable.get(ids)).toStrictEqual(expectedGetNoneResults);
				// save them
				expect(await ddbTable.save(jsonObjects)).toBe(true);
				// show they are there
				expect(await ddbTable.get(ids)).toStrictEqual(expectedGetAllResults);
			}, timeout);

			test(tagLiterals`ddbTable.forEachAsync(fn)`, async () => {
				const ddbTable = await getDdbTable();
				await ddbTable.forEachAsync(async (value, index, array) => {
					expect(ids.includes(value.id)).toBe(true);
				});
			}, timeout);

			test(`ddbTable.get(...)`, async () => {
				const ddbTable = await getDdbTable();
				// reverse list and fetch
				const reversedIds = ids.slice().reverse();
				// show the results are ordered as the keys
				expect(await ddbTable.get(reversedIds)).toStrictEqual(expectedGetAllResultsReversed);
			}, timeout);

			test(tagLiterals`ddbTable.delete(...) --> ${expectedDeleteAllResults}`, async () => {
				const ddbTable = await getDdbTable();
				// show they are there
				expect(await ddbTable.get(ids)).toStrictEqual(expectedGetAllResults);
				// delete them
				expect(await ddbTable.delete(ids)).toBe(true);
				// show they aren't there
				expect(await ddbTable.get(ids)).toStrictEqual(expectedGetNoneResults);
			}, timeout);

			test(`ddbTable.drop()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await drop(ddbTable)).toBe(true);
			}, timeout);

		});

		describe("DdbTable // serialize round-trips (all types)", () => {

			const objectType = "RoundTrip";
			const getDdbTable = () => initDdbTable(objectType);

			// fixed digit-string ids satisfy the RepoId snowflake template without a generator —
			// the annotation keeps them from widening to string inside the item literals
			const primitivesId: RepoId = "1000000000000000001";
			const collectionsId: RepoId = "1000000000000000002";
			const binaryId: RepoId = "1000000000000000003";
			const referencesId: RepoId = "1000000000000000004";
			const circularId: RepoId = "1000000000000000005";
			const listId: RepoId = "1000000000000000006";

			const date = new Date("2020-06-01T12:34:56.789Z");

			test(`ddbTable.ensure()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await ensure(ddbTable)).toBe(true);
			}, timeout);

			test(`primitives and wrappers round-trip through the wire`, async () => {
				const ddbTable = await getDdbTable();

				const item = {
					id:primitivesId,
					objectType,
					nullValue:null,
					trueValue:true,
					falseValue:false,
					emptyString:"",
					string:"hello \"world\"",
					integer:42,
					decimal:-1.25,
					negativeZero:-0,
					notANumber:NaN,
					positiveInfinity:Infinity,
					negativeInfinity:-Infinity,
					bigint:12345678901234567890n,
					undefinedValue:undefined,
					date,
					boxedString:new String("boxed"),
					boxedNumber:new Number(5),
					boxedBoolean:new Boolean(true),
				};

				expect(await ddbTable.save(item)).toBe(true);

				const fetched = await ddbTable.get<any>(primitivesId);
				expect(fetched).toStrictEqual({
					...item,
					// boxed primitives come back by value — the convention JSON shares
					boxedString:"boxed",
					boxedNumber:5,
					boxedBoolean:true,
				});

				// identity-level checks equality alone can't prove
				expect(Object.is(fetched.negativeZero, -0)).toBe(true);
				expect(Number.isNaN(fetched.notANumber)).toBe(true);
			}, timeout);

			test(`collections round-trip through the wire`, async () => {
				const ddbTable = await getDdbTable();

				const item = {
					id:collectionsId,
					objectType,
					nested:{ list:[1, "two", null, true], deep:{ deeper:{ value:"x" } } },
					arrayWithUndefined:[undefined, 1],
					stringSet:new Set(["a", "b"]),       // native SS
					numberSet:new Set([1, 2]),           // native NS
					mixedSet:new Set([1, "two", date]),  // $set with a Date member
					specialSet:new Set([NaN]),           // $set fall-through — NS can't carry NaN (node's Set also normalizes -0 to +0, so it can never appear as a member)
					emptySet:new Set(),                  // $set with an empty L
					dateMap:new Map<unknown, unknown>([[date, 1n], ["k", undefined], [NaN, "v"]]),
					emptyMap:new Map(),
				};

				expect(await ddbTable.save(item)).toBe(true);

				const fetched = await ddbTable.get<any>(collectionsId);
				expect(fetched).toStrictEqual(item);

				const special = [...fetched.specialSet];
				expect(special.some((value:unknown) => Number.isNaN(value))).toBe(true);
			}, timeout);

			test(`binary round-trips — plain Uint8Array widens to Buffer on the way back`, async () => {
				const ddbTable = await getDdbTable();

				const buffer = Buffer.from([0, 1, 254, 255]);
				const bytes = new Uint8Array([104, 105]);
				const backing = new Uint8Array([9, 104, 105, 9]);
				const view = backing.subarray(1, 3);

				expect(await ddbTable.save({ id:binaryId, objectType, buffer, bytes, view, emptyBuffer:Buffer.alloc(0) })).toBe(true);

				const fetched = await ddbTable.get<any>(binaryId);
				expect(Buffer.isBuffer(fetched.buffer)).toBe(true);
				expect(fetched.buffer.equals(buffer)).toBe(true);

				// the documented divergence: B carries no subtype marker, so a plain Uint8Array comes back as a Buffer
				expect(Buffer.isBuffer(fetched.bytes)).toBe(true);
				expect([...fetched.bytes]).toStrictEqual([104, 105]);

				// the view encodes only its own window
				expect([...fetched.view]).toStrictEqual([104, 105]);

				expect(Buffer.isBuffer(fetched.emptyBuffer)).toBe(true);
				expect(fetched.emptyBuffer.length).toBe(0);
			}, timeout);

			test(`shared references and cycles restore as real identity`, async () => {
				const ddbTable = await getDdbTable();

				// DDB doesn't guarantee M member order — the two-pass ref resolver must not depend on it
				const shared = { x:1 };
				expect(await ddbTable.save({ id:referencesId, objectType, a:shared, b:shared })).toBe(true);

				const fetched = await ddbTable.get<{ id:RepoId; objectType:string; a:any; b:any }>(referencesId);
				expect(fetched!.b).toBe(fetched!.a);
				expect(fetched!.a).toStrictEqual({ x:1 });

				// a cycle back to the item root
				const circular:any = { id:circularId, objectType };
				circular.self = circular;
				expect(await ddbTable.save(circular)).toBe(true);

				const fetchedCircular = await ddbTable.get<{ id:RepoId; objectType:string; self:any }>(circularId);
				expect(fetchedCircular!.self).toBe(fetchedCircular);

				// a cycle through an array
				const listItem:any = { id:listId, objectType };
				listItem.list = [listItem];
				expect(await ddbTable.save(listItem)).toBe(true);

				const fetchedList = await ddbTable.get<{ id:RepoId; objectType:string; list:any[] }>(listId);
				expect(fetchedList!.list[0]).toBe(fetchedList);
			}, timeout);

			test(`ddbTable.drop()`, async () => {
				const ddbTable = await getDdbTable();
				expect(await drop(ddbTable)).toBe(true);
			}, timeout);

		});
	});
});

afterAll(async () => {
	_ddbRepo?.destroy();
});