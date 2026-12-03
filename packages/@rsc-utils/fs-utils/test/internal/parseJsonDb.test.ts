import { describe, expect, test } from "vitest";
import * as parseJsonDbModule from "../../build/internal/parseJsonDb.js";

// TYPING GAP: parseJsonDb is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { parseJsonDb } = parseJsonDbModule as unknown as {
	parseJsonDb:<T>(raw:string | undefined) => T[];
};

describe("fs", () => {
	describe("parseJsonDb", () => {

		test(`nil raw resolves []`, () => {
			expect(parseJsonDb(undefined)).toStrictEqual([]);
		});

		test(`parses one json item per line`, () => {
			expect(parseJsonDb<{ index:number }>(`{"index":0}\n{"index":1}`)).toStrictEqual([ { index:0 }, { index:1 } ]);
		});

		test(`blank lines (including the trailing newline's) are skipped, not parsed`, () => {
			expect(parseJsonDb<{ index:number }>(`{"index":0}\n\n  \n`)).toStrictEqual([ { index:0 } ]);
		});

		test(`whitespace around a line is trimmed before parsing`, () => {
			expect(parseJsonDb<{ index:number }>(`   {"index":0}   `)).toStrictEqual([ { index:0 } ]);
		});

		test(`revives encodeJson wrappers`, () => {
			expect(parseJsonDb<{ big:bigint }>(`{"big":{"$bigint":"9223372036854775807"}}`)).toStrictEqual([ { big:9223372036854775807n } ]);
		});

		test(`unparseable lines are logged and skipped, valid lines survive`, () => {
			expect(parseJsonDb<{ index:number }>(`{oops\n{"index":0}\nnot json at all`)).toStrictEqual([ { index:0 } ]);
		});

	});
});
