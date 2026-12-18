import { projects, isExpectedPage } from "./destinations.ts";

// Optional audit. A transient failure never changes the published directory.
async function inspect(url: string) {
  try {
    const response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const type = response.headers.get("content-type") ?? "";
    await response.body?.cancel();
    return {
      ok: isExpectedPage(url, response.url, response.status, type),
      detail: [response.status, type, response.url].join(" "),
    };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

if (import.meta.main) {
  const urls = [
    ...new Set(projects.flatMap((p) => (p.site ? [p.site, p.repository] : [p.repository]))),
  ];
  const queue = [...urls];
  let failures = 0;
  async function next() {
    while (queue.length) {
      const url = queue.shift()!;
      const { ok, detail } = await inspect(url);
      if (!ok) failures++;
      console.log(new Date().toISOString(), ok ? "OK" : "CHECK", url, detail);
    }
  }
  await Promise.all(Array.from({ length: 3 }, next));
  console.log(
    urls.length - failures,
    "of",
    urls.length,
    "URLs served HTML at the expected origin.",
  );
  if (failures) process.exitCode = 1;
}
