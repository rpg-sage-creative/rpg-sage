import { describe, expect, test } from "vitest";
import { generateUuid, isUuid } from "../../build/index.js";

const ts = 1700000000000;
const tsHexPrefix = "018bcfe5-6800";

describe("uuid", () => {
	describe("generateUuid", () => {

		test(`generateUuid() returns a valid v7 uuid`, () => {
			const uuid = generateUuid();
			expect(isUuid(uuid)).toBe(true);
			expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		});

		describe("timestamp (ts)", () => {

			test(`the first 48 bits encode the ts in hex`, () => {
				expect(generateUuid({ ts }).slice(0, 13)).toBe(tsHexPrefix);
			});

			test(`a bigint ts is accepted and encoded the same way`, () => {
				expect(generateUuid({ ts: BigInt(ts) }).slice(0, 13)).toBe(tsHexPrefix);
			});

			test(`a Date ts is accepted and encoded the same way`, () => {
				expect(generateUuid({ ts: new Date(ts) }).slice(0, 13)).toBe(tsHexPrefix);
			});

			test(`epoch timestamps are honored — Date(0) and 0 map to hex-zero ts`, () => {
				expect(generateUuid({ ts: new Date(0) }).slice(0, 13)).toBe("00000000-0000");
				expect(generateUuid({ ts: 0 }).slice(0, 13)).toBe("00000000-0000");
			});

			test(`a NaN ts falls back to the current time (guarded like generateSnowflake)`, () => {
				const before = Date.now();
				const uuid = generateUuid({ ts: NaN });
				const msecs = parseInt(`${uuid.slice(0, 8)}${uuid.slice(9, 13)}`, 16);
				expect(msecs).toBeGreaterThanOrEqual(before);
				expect(msecs).toBeLessThanOrEqual(Date.now());
			});

			test(`an invalid Date falls back to the current time (coerced through +ts)`, () => {
				const before = Date.now();
				const uuid = generateUuid({ ts: new Date(NaN) });
				const msecs = parseInt(`${uuid.slice(0, 8)}${uuid.slice(9, 13)}`, 16);
				expect(msecs).toBeGreaterThanOrEqual(before);
				expect(msecs).toBeLessThanOrEqual(Date.now());
			});

		});

		describe("sequence (seq)", () => {

			test(`seq is encoded into the version/variant region deterministically`, () => {
				const uuid = generateUuid({ ts, seq: 5 });
				expect(uuid.slice(14, 18)).toBe("7000");
				expect(uuid.slice(19, 23)).toBe("8000");
				// seq 5 << 2 = 0x14 — the high nibble of the first node byte is deterministic...
				expect(uuid.slice(24, 25)).toBe("1");
			});

			test(`seq 0 is honored for both number and bigint, producing zero sequence bits`, () => {
				const numeric = generateUuid({ ts, seq: 0 });
				const big = generateUuid({ ts, seq: 0n });
				for (const uuid of [numeric, big]) {
					expect(uuid.slice(14, 18)).toBe("7000");
					expect(uuid.slice(19, 23)).toBe("8000");
					// the low bits of the first node byte stay random even with a fixed seq...
					expect(uuid.slice(24, 25)).toBe("0");
				}
				// ...so two calls still differ overall
				expect(numeric).not.toBe(big);
			});

			test(`a bigint seq beyond Number precision keeps its low 32 bits (masked before conversion)`, () => {
				const uuid = generateUuid({ ts, seq: (1n << 60n) | 5n });
				expect(uuid.slice(14, 18)).toBe("7000");
				expect(uuid.slice(19, 23)).toBe("8000");
				// low-32 bits are 5 — same deterministic node byte region as seq: 5
				expect(uuid.slice(24, 25)).toBe("1");
			});

			test(`fractional and NaN seq fall back to a random sequence per call`, () => {
				for (const seq of [5.5, NaN]) {
					const uuid = generateUuid({ ts, seq });
					expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
					// random seq plus fresh node bytes: identical args produce different uuids
					expect(uuid).not.toBe(generateUuid({ ts, seq }));
				}
			});

			test(`a lone valid seq passes through with random timestamp`, () => {
				const uuid = generateUuid({ seq: 5 });
				expect(isUuid(uuid)).toBe(true);
				expect(uuid.slice(14, 18)).toBe("7000");
				expect(uuid.slice(19, 23)).toBe("8000");
			});

			test(`empty args behave like bare generation (v7's stateful path, not an options object)`, () => {
				const empty = generateUuid({});
				expect(isUuid(empty)).toBe(true);
				// all-invalid args take the same default path and still produce valid v7 uuids
				expect(isUuid(generateUuid({ ts: NaN, seq: 5.5 }))).toBe(true);
			});

		});

	});
});
