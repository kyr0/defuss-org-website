import { afterAll, beforeAll, expect, test } from "bun:test";
import { brotliDecompressSync } from "node:zlib";
import type { Retriever } from "defuss-search";
import { createColbertReranker } from "defuss-vectorsearch/onnx.js";
import { projects } from "../scripts/destinations.ts";
import { createMeaning } from "../src/semantic.ts";
import { createProjectSearch, documents } from "../src/search.ts";
import type { Group } from "../src/catalog.ts";

// The published model files, run by ONNX Runtime in Bun. The browser test covers the download.
const colbert = createColbertReranker({
  model: "1.5m",
  device: "wasm",
  loadFile: async (path) => {
    const file = Bun.file(new URL("../assets/model/" + path + ".br", import.meta.url));
    return new Uint8Array(brotliDecompressSync(await file.bytes()));
  },
});
let meaning: Retriever | undefined;
const ranked = createProjectSearch(projects, () => meaning);
const search = async (query: string, group: Group = "all") => {
  const { visible, related } = await ranked({ query, group });
  return { slugs: visible.map((p) => p.slug), related };
};

beforeAll(async () => {
  expect(await search("login system")).toEqual({ slugs: [], related: false });
  meaning = await createMeaning(colbert, documents(projects));
}, 60_000);
afterAll(() => colbert.dispose());

test("Queries without a word match find related projects by meaning", async () => {
  for (const [query, slug] of [
    ["login system", "auth"],
    ["sortable table", "dataview"],
    ["make a phone app from my website", "tauri"],
    ["keep JavaScript types when serializing", "dson"],
    ["detect which language a text is written in", "lid"],
    ["Schlagzeug", "drum-machine"],
  ]) {
    const { slugs, related } = await search(query);
    expect(slugs[0]).toBe(slug);
    expect(slugs.length).toBeLessThanOrEqual(6);
    expect(related).toBe(true);
  }
  const music = (await search("old school game music")).slugs;
  expect(music).toContain("midi-synth");
  expect(music).toContain("music-workstation");
  expect(await search("login system", "audio")).toEqual({ slugs: [], related: true });
});

test("Word matches decide the list when there are any", async () => {
  const words = createProjectSearch(projects);
  for (const query of ["synth", "midi", "OPFS posix", "vector search", "typescript", "storage"]) {
    const { slugs, related } = await search(query);
    const expected = (await words({ query, group: "all" })).visible.map((p) => p.slug);
    expect(slugs.toSorted()).toEqual(expected.toSorted());
    expect(related).toBe(false);
  }
  for (const { slug } of projects) {
    expect((await search("defuss-" + slug)).slugs).toEqual([slug]);
    expect((await search(slug)).slugs[0]).toBe(slug);
  }
});

test("A query unrelated to every project stays empty", async () => {
  for (const query of ["pizza recipe", "weather tomorrow", "tax return"])
    expect(await search(query)).toEqual({ slugs: [], related: false });
});
