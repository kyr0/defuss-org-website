import { brotliCompressSync, gzipSync } from "node:zlib";
import { projects } from "./destinations.ts";
import { createProjectSearch } from "../src/search.ts";

if (Bun.argv.includes("--bench")) {
  const search = createProjectSearch(projects);
  const times: number[] = [];
  const terms = ["defuss", "vector search", "midi", "OPFS posix", "defuss-db", "unknownpacket"];
  let hits = 0;
  for (let n = 0; n < 100; n++) {
    for (const query of terms) {
      const start = performance.now();
      hits += (await search({ query, group: "all" })).total;
      times.push(performance.now() - start);
    }
  }
  times.sort((a, b) => a - b);
  console.log({
    projects: projects.length,
    queries: times.length,
    hits,
    medianMs: times[300],
    p95Ms: times[570],
  });
} else {
  const files = [
    "index.html",
    "style.css",
    "directory.js",
    "semantic.js",
    "assets/inter-latin.woff2",
    "assets/mark.svg",
  ];
  const metrics = await Promise.all(
    files.map(async (file) => {
      const bytes = await Bun.file("docs/" + file).bytes();
      return {
        file,
        raw: bytes.length,
        gzip: gzipSync(bytes).length,
        brotli: brotliCompressSync(bytes).length,
      };
    }),
  );
  console.table(metrics);
  await Bun.write("output/sizes.json", JSON.stringify(metrics, null, 2) + "\n");
}
