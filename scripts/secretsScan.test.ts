import { describe, expect, test } from "vitest";
import { scanText } from "./secretsScan";

describe("secrets scan", () => {
  test("flags an Anthropic key", () => {
    const f = scanText("const k = 'sk-ant-api03-" + "a".repeat(40) + "';");
    expect(f.map((x) => x.rule)).toContain("anthropic-key");
  });
  test("flags an AWS access key", () => {
    expect(scanText("id=AKIA" + "ABCDEFGHIJKLMNOP").map((x) => x.rule)).toContain("aws-access-key");
  });
  test("flags a private key block", () => {
    expect(scanText("-----BEGIN RSA PRIVATE KEY-----").map((x) => x.rule)).toContain("private-key-block");
  });
  test("flags a hard-coded api key assignment", () => {
    expect(scanText('apiKey: "' + "x".repeat(30) + '"').map((x) => x.rule)).toContain("hardcoded-api-key");
  });
  test("passes ordinary code and env-var reads", () => {
    expect(scanText("const k = process.env.ANTHROPIC_API_KEY;\nconst x = 'sk-ant-'; // prefix only")).toEqual([]);
  });
  test("never echoes the full secret", () => {
    const secret = "sk-ant-api03-" + "b".repeat(40);
    const f = scanText(secret);
    expect(JSON.stringify(f)).not.toContain(secret);
  });
});
