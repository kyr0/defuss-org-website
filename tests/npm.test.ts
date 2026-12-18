import { test, expect } from "bun:test";
import { packageEndpoints, versionFrom } from "../src/npm.ts";

test("Package requests use the latest tag on the two metadata providers", () => {
  expect(packageEndpoints("defuss-auth")).toEqual([
    "https://registry.npmjs.org/defuss-auth/latest",
    "https://data.jsdelivr.com/v1/package/resolve/npm/defuss-auth@latest",
  ]);
  for (const name of ["defuss-x/../y", "defuss-", "defuss-a?b", "#tag", "other"]) {
    expect(() => packageEndpoints(name)).toThrow("Invalid package name");
  }
});

test("Parse registry and CDN versions, rejecting mismatches and invalid metadata", () => {
  const name = "defuss-auth";
  for (const version of ["0.0.1", "12.34.56", "1.2.3-rc.2+build.42"]) {
    expect(versionFrom({ name, version }, name)).toBe(version);
    expect(versionFrom({ version }, name)).toBe(version);
  }
  for (const payload of [
    null,
    1,
    [],
    {},
    { name: "defuss-db", version: "1.2.3" },
    { version: null },
    { version: 13 },
    { version: "latest" },
    { version: "1.2.3-" },
    { version: "<img src=x>" },
    { version: "1.0.0+" + "x".repeat(128) },
  ]) {
    expect(versionFrom(payload, name)).toBeNull();
  }
});
