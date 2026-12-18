import { join, resolve } from "node:path";
import { readdirSync } from "node:fs";

// Serve only files from the built site. Never expose source files or .env.
export function startSite(port: number) {
  const root = resolve(import.meta.dir, "../docs");
  const paths = new Map<string, string>([["/", "index.html"]]);
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const relative = join(entry.parentPath, entry.name)
      .slice(root.length + 1)
      .replaceAll("\\", "/");
    paths.set("/" + relative, relative);
  }
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch(request) {
      if (request.method !== "GET" && request.method !== "HEAD")
        return new Response("Method not allowed", { status: 405 });
      const file = paths.get(new URL(request.url).pathname);
      if (!file) return new Response("Not found", { status: 404 });
      return new Response(Bun.file(join(root, file)), { headers: { "Cache-Control": "no-cache" } });
    },
  });
}

// VERIFIED: another local program can hold 8080, and a fixed default then fails with
// EADDRINUSE. Only a PORT from the environment is binding. Otherwise the OS picks a port.
function startPreview() {
  const fixed = process.env.PORT;
  if (fixed) {
    const port = Number(fixed);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError("Invalid PORT");
    return startSite(port);
  }
  try {
    return startSite(8080);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    console.log(new Date().toISOString(), "WARN Port in use, choosing another port=8080");
    return startSite(0);
  }
}

if (import.meta.main) {
  const server = startPreview();
  // make start and make status look up the URL in this line by process ID.
  console.log(new Date().toISOString(), `INFO Listening pid=${process.pid} url=${server.url}`);
  const close = () => void server.stop(true);
  process.once("SIGTERM", close);
  process.once("SIGINT", close);
}
