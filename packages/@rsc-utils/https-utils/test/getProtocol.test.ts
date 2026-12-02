import followRedirects from "follow-redirects";
import http from "node:http";
import https from "node:https";
import { describe, expect, test } from "vitest";
import { getProtocol } from "../build/index.js";

describe("https", () => {
	describe("getProtocol", () => {

		describe("defaults to the follow-redirects wrappers", () => {

			test(`getProtocol("http://example.com") === followRedirects.http`, () => {
				expect(getProtocol("http://example.com")).toBe(followRedirects.http);
			});

			test(`getProtocol("https://example.com") === followRedirects.https`, () => {
				expect(getProtocol("https://example.com")).toBe(followRedirects.https);
			});

			test(`a bare host with no scheme falls through to https`, () => {
				expect(getProtocol("example.com")).toBe(followRedirects.https);
			});

			test(`an unrecognized scheme (ftp://) is not http, so it returns https`, () => {
				expect(getProtocol("ftp://example.com")).toBe(followRedirects.https);
			});

			test(`an empty string returns https`, () => {
				expect(getProtocol("")).toBe(followRedirects.https);
			});

		});

		describe("scheme matching is case-insensitive", () => {

			test(`getProtocol("HTTP://example.com") === followRedirects.http`, () => {
				expect(getProtocol("HTTP://example.com")).toBe(followRedirects.http);
			});

			test(`getProtocol("HTTPS://example.com") === followRedirects.https`, () => {
				expect(getProtocol("HTTPS://example.com")).toBe(followRedirects.https);
			});

			test(`mixed-case "HtTpS://" still matches https`, () => {
				expect(getProtocol("HtTpS://example.com")).toBe(followRedirects.https);
			});

		});

		describe("followRedirects=false returns the raw node modules", () => {

			test(`getProtocol("http://example.com", false) === node:http`, () => {
				expect(getProtocol("http://example.com", false)).toBe(http);
			});

			test(`getProtocol("https://example.com", false) === node:https`, () => {
				expect(getProtocol("https://example.com", false)).toBe(https);
			});

			test(`case-insensitivity holds with followRedirects=false — "HTTP://" === node:http`, () => {
				expect(getProtocol("HTTP://example.com", false)).toBe(http);
			});

			test(`a bare host with followRedirects=false falls through to node:https`, () => {
				expect(getProtocol("example.com", false)).toBe(https);
			});

		});

	});
});
