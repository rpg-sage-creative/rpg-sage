import { describe, expect, test } from "vitest";
import { DdbRepo, isDdbClientConfig, LocalContainerDdbClientConfig } from "../../build/index.js";

const valid = {
	accessKeyId:"ACCESSKEYID",
	endpoint:"http://localhost:8000",
	region:"us-east-1",
	secretAccessKey:"SECRETACCESSKEY",
};

describe("isDdbClientConfig", () => {

	describe("true", () => {

		test(`all four keys with valid types`, () => {
			expect(isDdbClientConfig(valid)).toBe(true);
		});

	});

	describe("false when a key is missing", () => {

		test(`accessKeyId`, () => {
			const { accessKeyId, ...rest } = valid;
			expect(isDdbClientConfig(rest)).toBe(false);
		});

		test(`endpoint`, () => {
			const { endpoint, ...rest } = valid;
			expect(isDdbClientConfig(rest)).toBe(false);
		});

		test(`region`, () => {
			const { region, ...rest } = valid;
			expect(isDdbClientConfig(rest)).toBe(false);
		});

		test(`secretAccessKey`, () => {
			const { secretAccessKey, ...rest } = valid;
			expect(isDdbClientConfig(rest)).toBe(false);
		});

	});

	describe("false when a key has the wrong type", () => {

		test(`accessKeyId / secretAccessKey must be strings`, () => {
			expect(isDdbClientConfig({ ...valid, accessKeyId:1 })).toBe(false);
			expect(isDdbClientConfig({ ...valid, secretAccessKey:undefined })).toBe(false);
		});

		test(`endpoint must pass isUrl`, () => {
			expect(isDdbClientConfig({ ...valid, endpoint:"not a url" })).toBe(false);
		});

		test(`region must be a listed AwsRegion`, () => {
			expect(isDdbClientConfig({ ...valid, region:"local" })).toBe(false);
		});

	});

	describe("false for non-objects", () => {

		test(`null and primitives`, () => {
			expect(isDdbClientConfig(null)).toBe(false);
			expect(isDdbClientConfig(undefined)).toBe(false);
			expect(isDdbClientConfig("config")).toBe(false);
		});

	});

	describe("LocalContainerDdbClientConfig", () => {

		test(`DESIGN: the package's own LocalContainerDdbClientConfig passes via identity — region "local" is not a listed AwsRegion`, () => {
			expect(isDdbClientConfig(LocalContainerDdbClientConfig)).toBe(true);
		});

		test(`DdbRepo.DdbClientConfig === LocalContainerDdbClientConfig`, () => {
			expect(isDdbClientConfig(DdbRepo.DdbClientConfig)).toBe(true);
		});

		test(`the identity exemption does not extend to a structural copy — same values, still false`, () => {
			expect(isDdbClientConfig({ ...DdbRepo.DdbClientConfig })).toBe(false);
		});

	});

});
