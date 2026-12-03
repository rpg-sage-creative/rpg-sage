import { describe, expect, test } from "vitest";
import { isSnsClientConfig } from "../../build/index.js";

const valid = {
	accessKeyId:"ACCESSKEYID",
	region:"us-east-1",
	secretAccessKey:"SECRETACCESSKEY",
	topicArn:"arn:aws:sns:us-east-1:000000000000:topic",
};

describe("isSnsClientConfig", () => {

	describe("true", () => {

		test(`all required keys, no subject`, () => {
			expect(isSnsClientConfig(valid)).toBe(true);
		});

		test(`subject is optional — a string subject passes`, () => {
			expect(isSnsClientConfig({ ...valid, subject:"a subject" })).toBe(true);
		});

	});

	describe("false when a key is missing or wrong", () => {

		test(`missing required keys`, () => {
			const { accessKeyId, ...noAccessKey } = valid;
			expect(isSnsClientConfig(noAccessKey)).toBe(false);

			const { region, ...noRegion } = valid;
			expect(isSnsClientConfig(noRegion)).toBe(false);

			const { secretAccessKey, ...noSecret } = valid;
			expect(isSnsClientConfig(noSecret)).toBe(false);

			const { topicArn, ...noTopicArn } = valid;
			expect(isSnsClientConfig(noTopicArn)).toBe(false);
		});

		test(`region must be a listed AwsRegion`, () => {
			expect(isSnsClientConfig({ ...valid, region:"local" })).toBe(false);
		});

		test(`QUIRK: subject is checked by presence, not value — an explicit undefined fails`, () => {
			expect(isSnsClientConfig({ ...valid, subject:undefined })).toBe(false);
		});

		test(`subject must be a string when present`, () => {
			expect(isSnsClientConfig({ ...valid, subject:1 })).toBe(false);
		});

	});

	describe("false for non-objects", () => {

		test(`null and primitives`, () => {
			expect(isSnsClientConfig(null)).toBe(false);
			expect(isSnsClientConfig(undefined)).toBe(false);
			expect(isSnsClientConfig("config")).toBe(false);
		});

	});

});
