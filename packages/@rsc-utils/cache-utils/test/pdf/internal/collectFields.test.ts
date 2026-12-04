import { describe, expect, test } from "vitest";
// TYPING GAP: @internal exports are stripped from the emitted .d.ts; runtime build is complete.
import * as internal from "../../../build/pdf/internal/index.js";

const { collectFields, collectCheckFields, collectTextFields } = internal as any;

describe("pdf", () => {
	describe("internal", () => {

		describe("collectFields", () => {

			test("missing json yields no fields", () => {
				expect(collectFields(undefined)).toEqual([]);
			});

			test("stamps pageIndex per page, text fields before check fields", () => {
				const json = { Pages:[
					{ Fields:[{ id:{ Id:"A" }, T:{ Name:"alpha" }, V:"1" }], Boxsets:[{ boxes:[{ id:{ Id:"B" }, T:{ Name:"box" }, checked:true }] }], Texts:[] },
					{ Fields:[{ id:{ Id:"C" }, T:{ Name:"alpha" }, V:"3" }], Boxsets:[], Texts:[] }
				] };
				expect(collectFields(json)).toEqual([
					{ name:"A", value:"1", pageIndex:0 },
					{ name:"B", checked:true, pageIndex:0 },
					{ name:"C", value:"3", pageIndex:1 }
				]);
			});

		});

		describe("collectTextFields", () => {

			test("keeps only named alpha fields, trimming name and value", () => {
				const page = { Fields:[
					{ id:{ Id:" Name " }, T:{ Name:"alpha" }, V:"  x  " },
					{ id:{ Id:"Box" }, T:{ Name:"box" } },
					{ id:{ Id:"  " }, T:{ Name:"alpha" } },
					{ T:{ Name:"alpha" } }
				], Boxsets:[], Texts:[] };
				expect(collectTextFields(page, 2)).toEqual([{ name:"Name", value:"x", pageIndex:2 }]);
			});

			test("missing V becomes an empty string", () => {
				const page = { Fields:[{ id:{ Id:"A" }, T:{ Name:"alpha" } }], Boxsets:[], Texts:[] };
				expect(collectTextFields(page, 0)).toEqual([{ name:"A", value:"", pageIndex:0 }]);
			});

		});

		describe("collectCheckFields", () => {

			test("keeps only named boxes and QUIRKs checked to strict true", () => {
				const page = { Fields:[], Texts:[], Boxsets:[{ boxes:[
					{ id:{ Id:"On" }, T:{ Name:"box" }, checked:true },
					{ id:{ Id:"Off" }, T:{ Name:"box" }, checked:"Off" },
					{ id:{ Id:"Unset" }, T:{ Name:"box" } },
					{ id:{ Id:"Text" }, T:{ Name:"alpha" }, checked:true },
					{ id:{ Id:"  " }, T:{ Name:"box" } }
				] }] };
				expect(collectCheckFields(page, 0)).toEqual([
					{ name:"On", checked:true, pageIndex:0 },
					{ name:"Off", checked:false, pageIndex:0 },
					{ name:"Unset", checked:false, pageIndex:0 }
				]);
			});

			test("skips boxsets without a boxes array", () => {
				expect(collectCheckFields({ Fields:[], Texts:[], Boxsets:[{}] }, 0)).toEqual([]);
			});

		});

	});
});
