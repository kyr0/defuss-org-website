import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { Script } from "node:vm";
import { categories, isCategory } from "../src/catalog.ts";
import projects from "../src/projects.json";
import { entries as inventory } from "../sources.json";
import { isExpectedPage } from "../scripts/destinations.ts";

const file = (path: string) => new URL("../" + path, import.meta.url);
const read = (path: string) => readFileSync(file(path), "utf8");
const published = JSON.parse(read("docs/projects.json"));
const html = read("docs/index.html");
const cards = [
  ...html.matchAll(/<li class="card project"[^>]+ id="defuss-([^"]+)">([\s\S]*?)<\/li>/g),
];
test("Each requested hostname has one disposition and all sourced entries are published", () => {
  assert.equal(inventory.length, 38);
  assert.equal(new Set(inventory.map((r) => r.host)).size, 38);
  const known = inventory.filter((r) => r.status !== "unresolved");
  assert.deepEqual(
    inventory.filter((r) => r.status === "unresolved").map((r) => r.slug),
    ["persistence"],
  );
  assert.equal(known.length, 37);
  assert.deepEqual(projects.map((p) => p.slug).sort(), known.map((p) => p.slug).sort());
  assert.equal(new Set(projects.map((p) => p.slug)).size, projects.length);
  assert.equal(projects.filter((p) => p.site).length, 30);
  assert.deepEqual(
    projects
      .filter((p) => !p.site)
      .map((p) => p.slug)
      .sort(),
    ["auth", "backplane", "logs", "o11y", "scheduler", "serve", "vfs"],
  );
  assert.equal(new Set(projects.flatMap((p) => (p.npm ? [p.npm] : []))).size, 33);
  assert.deepEqual(
    projects
      .filter((p) => !p.npm)
      .map((p) => p.slug)
      .sort(),
    ["container", "decide", "graph", "vae"],
  );
  for (const p of projects) {
    const r = known.find((x) => x.slug === p.slug);
    assert.ok(r);
    assert.ok(isCategory(p.category));
    assert.match(p.blob, /^[a-f0-9]{40}$/);
    assert.equal(r.host, p.slug + ".defuss.org");
    assert.equal(r.repository, "kyr0/defuss-" + p.slug);
    assert.equal(p.repository, "https://github.com/" + r.repository);
    assert.equal(p.site, r.githubPages ? "https://" + r.host + "/" : null);
    if (r.docsCNAME) assert.equal(r.docsCNAME, r.host);
    assert.equal(
      p.source,
      p.repository + "/blob/main/" + (r.githubPages ? "docs/index.html" : "README.md"),
    );
    assert.equal(r.source, p.source);
    assert.ok(p.description.length > 35);
  }
  for (const g of Object.keys(categories)) assert.ok(projects.some((p) => p.category === g));
});

test("Static HTML includes every title, summary, website or README, and GitHub link", () => {
  assert.equal(cards.length, projects.length);
  assert.doesNotMatch(html, /persistence\.defuss\.org|kyr0\/defuss-persistence/);
  for (const [i, [, slug, markup]] of cards.entries()) {
    const p = projects[i];
    assert.equal(slug, p.slug);
    assert.ok(markup.includes(">defuss-" + slug + "</a>"));
    assert.ok(markup.includes(p.description.replaceAll("&", "&amp;")));
    const links = [...markup.matchAll(/<a [^>]+href="([^"]+)"/g)].map((m) => m[1]);
    const primary = p.site || p.repository + "#readme";
    const badge = p.npm ? "https://www.npmjs.com/package/" + p.npm : p.repository + "#readme";
    assert.deepEqual(links, [primary, badge, primary, p.repository]);
    assert.equal(markup.match(/\bpackage-badge\b/g)?.length, 1);
    if (p.npm) {
      assert.equal(p.npm, "defuss-" + slug);
      assert.ok(markup.includes('data-package="' + p.npm + '"'));
      assert.ok(markup.includes('<span class="version">Package</span>'));
    } else {
      assert.ok(markup.includes("Source</a>"));
      assert.doesNotMatch(markup, /data-package/);
    }
    assert.ok(markup.includes(p.site ? "Website</a>" : "README</a>"));
  }
});

test("JSON, JSON-LD, and llms.txt agree with the catalog", () => {
  const structured = JSON.parse(
    html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)![1],
  );
  const text = read("docs/llms.txt");
  assert.equal(structured.mainEntity.numberOfItems, projects.length);
  assert.equal(published.length, projects.length);
  for (const [i, p] of projects.entries()) {
    assert.equal(published[i].name, "defuss-" + p.slug);
    assert.equal(published[i].description, p.description);
    assert.ok(isCategory(p.category));
    assert.equal(published[i].category, categories[p.category]);
    assert.equal(published[i].source, p.source);
    assert.equal(published[i].npm, p.npm ? "https://www.npmjs.com/package/" + p.npm : null);
    assert.ok(!("version" in published[i]));
    if (p.npm) assert.ok(text.includes("[npm](" + published[i].npm + ")"));
    assert.equal(structured.mainEntity.itemListElement[i].url, p.site || p.repository);
    assert.ok(
      text.includes("[defuss-" + p.slug + "](" + (p.site || p.repository + "#readme") + ")"),
    );
  }
});

test("Internal anchor targets, local assets, SVG references and JavaScript resolve", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, path] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (path.startsWith("#")) assert.ok(ids.includes(path.slice(1)), path);
    else if (!path.startsWith("https://")) assert.ok(existsSync(file("docs/" + path)), path);
  }
  for (const [, id] of html.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), id);
  for (const [, path] of read("docs/style.css").matchAll(/url\("([^"]+)"\)/g))
    assert.ok(existsSync(file("docs/" + path)), path);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
  new Script(read("docs/directory.js"));
  assert.equal(read("docs/CNAME"), "defuss.org\n");
  assert.ok(existsSync(file("docs/.nojekyll")));
});

test("The link audit accepts HTML only from the expected origin", () => {
  const url = "https://search.defuss.org/";
  assert.ok(isExpectedPage(url, url, 200, "text/html; charset=utf-8"));
  assert.ok(!isExpectedPage(url, url, 404, "text/html"));
  assert.ok(!isExpectedPage(url, url, 200, "application/json"));
  assert.ok(!isExpectedPage(url, "https://other.example/", 200, "text/html"));
  assert.ok(!isExpectedPage(url, "http://search.defuss.org/", 200, "text/html"));
});

test("The Pages build ships the six shadcn components and loads model code on demand only", () => {
  const style = read("docs/style.css");
  for (const component of ["button", "card", "dialog", "input", "kbd", "badge"]) {
    assert.ok(style.includes("/* defuss-shadcn / " + component + " */"));
  }
  for (const name of ["btn", "card", "dialog", "kbd", "badge", "input"]) {
    assert.ok(html.includes('class="' + name + '"') || html.includes('class="' + name + " "));
  }
  const page = read("docs/directory.js");
  assert.deepEqual(page.match(/\bimport\s*\([^)]*\)/g), ['import("./semantic.js")']);
  assert.doesNotMatch(page, /onnxruntime|turboquant\.js/);
  assert.doesNotMatch(html, /semantic\.js/);
  const licenses = read("docs/assets/defuss-LICENSES.txt");
  assert.equal(licenses.match(/^defuss-[\w-]+ \d/gm)?.length, 9);
});
