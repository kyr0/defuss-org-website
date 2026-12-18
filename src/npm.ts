// npm's latest tag is the release installed by default. The fallback endpoint
// returns the resolved tag as JSON too, without downloading package code.
export function versionFrom(payload: unknown, name: string): string | null {
  if (!payload || typeof payload !== "object" || !("version" in payload)) return null;
  if ("name" in payload && payload.name !== name) return null;
  const { version } = payload;
  return typeof version === "string" &&
    version.length <= 128 &&
    /^\d+\.\d+\.\d+(?:-[\da-z-]+(?:\.[\da-z-]+)*)?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i.test(version)
    ? version
    : null;
}

export function packageEndpoints(name: string) {
  if (!/^defuss-[a-z0-9-]+$/.test(name)) throw new Error("Invalid package name");
  return [
    "https://registry.npmjs.org/" + name + "/latest",
    "https://data.jsdelivr.com/v1/package/resolve/npm/" + name + "@latest",
  ];
}

export async function latestVersion(name: string): Promise<string | null> {
  for (const endpoint of packageEndpoints(name)) {
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(5000),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-cache",
      });
      if (response.status === 404) return null;
      if (!response.ok) continue;
      const version = versionFrom(await response.json(), name);
      if (version) return version;
    } catch {
      // A slow or unreachable registry must not block search or navigation.
    }
  }
  return null;
}
