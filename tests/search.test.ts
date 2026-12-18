import { test, expect } from "bun:test";
import { createProjectSearch } from "../src/search.ts";
import {
  categories,
  isCategory,
  filterUrl,
  readFilters,
  resultLabel,
  type Group,
} from "../src/catalog.ts";
import data from "../src/projects.json";

const projects = data.map((p) => {
  const { category } = p;
  if (!isCategory(category)) throw new Error(category);
  return { ...p, category };
});
const ranked = createProjectSearch(projects);
async function search(query: string, group: Group = "all") {
  return (await ranked({ query, group })).visible.map((p) => p.slug);
}

test("Every package ranks first by full name, slug and spaced words", async () => {
  for (const { slug } of projects) {
    expect(await search("DEFUSS-" + slug)).toEqual([slug]);
    for (const input of [slug, slug.replaceAll("-", " ")]) {
      expect((await search(input))[0]).toBe(slug);
    }
  }
  expect(await search("défuss–backplane")).toEqual(["backplane"]);
});

test("Hostnames, npm and repository URLs resolve to their exact package", async () => {
  for (const { slug, site, repository, npm } of projects) {
    if (npm) expect(await search("https://www.npmjs.com/package/" + npm)).toEqual([slug]);
    if (site) {
      expect(await search(site)).toEqual([slug]);
      expect(await search(new URL(site).hostname)).toEqual([slug]);
    }
    expect(await search(repository + "#readme")).toEqual([slug]);
  }
});

test("BM25 ranking, prefixes, aliases, empty searches and multiple terms", async () => {
  for (const [q, slug] of [
    ["authentication", "auth"],
    ["multiple apps", "backplane"],
    ["vector search", "vectorsearch"],
    ["lexical search", "lexicalsearch"],
    ["data view", "dataview"],
    ["OPL3", "midi-synth"],
    ["midi", "midi-synth"],
    ["cron", "scheduler"],
    ["OPFS posix", "vfs"],
    ["vec", "vectorsearch"],
  ]) {
    expect((await search(q))[0]).toBe(slug);
  }
  expect(await search("no-such-tool-xyz")).toEqual([]);
  expect(await search("поиск")).toEqual([]);
  expect(await search("")).toEqual(projects.map((p) => p.slug));
  expect(await search("defuss")).toHaveLength(projects.length);
});

test("Categories select from the complete ranking and retain the global hit count", async () => {
  for (const group of Object.keys(categories)) {
    if (!isCategory(group)) throw new Error(group);
    const members = projects.filter((p) => p.category === group).map((p) => p.slug);
    expect(await search("", group)).toEqual(members);
    const { visible, total } = await ranked({ query: "defuss", group });
    expect(total).toBe(projects.length);
    expect(visible.map((p) => p.slug).sort()).toEqual(members.sort());
  }
  expect(await search("defuss-db", "audio")).toEqual([]);
});

test("Search observes router cancellation", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(ranked({ query: "midi", group: "audio" }, controller.signal)).rejects.toThrow();
});

test("Filter URLs round-trip, retaining unrelated parameters, path and fragment", () => {
  const href = "https://defuss.org/sub/index.html?via=ref#projects";
  const state = { group: "ai", query: "vector & search" } as const;
  const url = filterUrl(href, state);
  expect(readFilters(new URL(url).search)).toEqual(state);
  expect(filterUrl(url, { group: "all", query: "   " })).toBe(href);
  for (const key of ["constructor", "__proto__", "unknown"]) {
    expect(readFilters("?category=" + key).group).toBe("all");
  }
  expect(readFilters("?q=" + "a".repeat(220)).query.length).toBe(160);
  expect(readFilters("?q=a%0Ab%0Dc").query).toBe("abc");
  expect(resultLabel(state, 1)).toBe("1 project in AI & Search for “vector & search”");
  expect(resultLabel(readFilters(""), 0)).toBe("0 projects");
  expect(resultLabel(state, 2, true)).toBe(
    "2 related projects in AI & Search for “vector & search”",
  );
});
