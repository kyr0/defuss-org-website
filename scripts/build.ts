import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { categories, queryLimit } from "../src/catalog.ts";
import { projects } from "./destinations.ts";
import symbols from "../src/icons.json";
import { bundle, componentStyles, notices } from "./bundle.ts";
import { illustration } from "../src/illustration.ts";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = (p: string) => readFileSync(p, "utf8");
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const [themeInit, directory] = await Promise.all([
  bundle("src/theme-init.ts"),
  bundle("src/main.ts"),
]);
const icons: Record<string, string> = symbols;
const profiles = Object.entries(categories);
const count = projects.length;
const icon = (id: string, css = "") => {
  if (!icons[id]) throw new Error("Missing icon " + id);
  return `<svg aria-hidden="true" focusable="false" class="icon ${css}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${id}"/></svg>`;
};
const brand = `<a class="brand" href="./index.html" aria-label="defuss home"><img src="assets/mark.svg" width="38" height="38" alt="">defuss</a>`;
const navLink = `<a href="https://github.com/kyr0/defuss" class="github-main" aria-label="defuss on GitHub">${icon("GitHub")}<span>GitHub</span></a>`;
const out = (path: string, body: string) => writeFileSync("docs/" + path, body);
const filter = ([key, label]: string[]) =>
  `<button type="button" class="btn filter" data-variant="outline" data-group="${key}" aria-pressed="${key === "all"}" aria-controls="catalog">${esc(label)}${key === "all" ? '<span class="count">' + count + "</span>" : ""}</button>`;
function card({
  slug,
  category,
  icon: glyph,
  description,
  keywords,
  site,
  repository,
  npm,
}: (typeof projects)[number]) {
  const name = "defuss-" + slug;
  const href = site || repository + "#readme";
  const label = site ? "Website" : "README";
  const group = esc(categories[category]);
  const badge = npm
    ? `<a class="badge package-badge" data-variant="outline" data-package="${npm}" href="https://www.npmjs.com/package/${npm}" aria-label="${npm} on npm"><img src="assets/npm.svg" alt="npm" width="31" height="10"><span class="version">Package</span></a>`
    : `<a class="badge package-badge source-badge" data-variant="outline" href="${repository}#readme" aria-label="${name} source and README" title="No public npm package. View the project source.">${icon("CodeXml")}Source</a>`;
  return `<li class="card project" data-group="${category}" data-keywords="${esc(keywords)}" id="defuss-${slug}">
        <div class="tile">${icon(glyph)}</div>
        <div class="project-heading">
          <h3 class="card-title"><a class="title-link" href="${href}">${name}</a></h3>
          ${badge}
        </div>
        <p class="card-description">${esc(description)}</p>
        <span class="badge tag" data-variant="secondary">${group}</span>
        <div class="card-footer actions">
          <a class="primary" aria-label="${name} ${label}" href="${href}">${icon(site ? "Globe" : "BookOpen")}${label}</a>
          <a class="repo" aria-label="${name} on GitHub" href="${repository}">${icon("GitHub")}GitHub</a>
        </div>
      </li>`;
}

const summary =
  "Open-source libraries and tools for the web, from UI components and databases to AI and audio.";
const listing = projects.map(({ slug, description, site, repository }, n) => ({
  "@type": "ListItem",
  position: n + 1,
  name: "defuss-" + slug,
  description,
  url: site || repository,
}));
const jsonLD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "defuss ecosystem",
  url: "https://defuss.org/",
  description: summary,
  mainEntity: { "@type": "ItemList", numberOfItems: count, itemListElement: listing },
}).replaceAll("<", "\\u003c");

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>defuss ecosystem · Open-source projects</title>
  <meta name="description" content="${esc(summary)}">
  <meta name="theme-color" content="#ffffff">
  <link rel="canonical" href="https://defuss.org/">
  <link rel="icon" type="image/svg+xml" href="assets/mark.svg">
  <link rel="alternate" type="application/json" title="Project catalog" href="projects.json">
  <script>${themeInit}</script>
  <link rel="stylesheet" href="style.css">
  <script type="application/ld+json">${jsonLD}</script>
  <script src="directory.js" defer></script>
</head>
<body id="top">
  <a class="skip" href="#projects">Skip to projects</a>
  <svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="symbols" aria-hidden="true" focusable="false"><defs>
    ${Object.entries(icons)
      .map(([id, path]) => '<symbol id="i-' + id + '" viewBox="0 0 24 24">' + path + "</symbol>")
      .join("\n    ")}
  </defs></svg>
  <header class="masthead">
    <div class="wrap bar">
      ${brand}
      <nav aria-label="Main">
        <a href="#projects" class="projects-nav">Projects</a>
        <button type="button" class="js-only" id="about" aria-haspopup="dialog">About</button>
        <span class="separator" aria-hidden="true"></span>
        ${navLink}
        <button type="button" class="btn square js-only" data-variant="outline" data-size="icon" id="theme" aria-label="Use dark theme" title="Use dark theme">${icon("Moon", "moon")}${icon("Sun", "sun")}</button>
      </nav>
    </div>
  </header>
  <main>
    <section class="hero" aria-labelledby="heading">
      <div class="wrap intro">
        <div class="copy">
          <h1 id="heading">defuss <span>ecosystem</span></h1>
          <p>${summary}</p>
          <form id="finder" role="search" class="js-only" action="#projects">
            ${icon("Search")}
            <input class="input" id="query" name="q" type="search" placeholder="Search projects…" aria-label="Search projects" aria-controls="catalog" autocomplete="off" spellcheck="false" maxlength="${queryLimit}" enterkeyhint="search">
            <kbd class="kbd" aria-hidden="true" id="shortcut">/</kbd>
            <button type="button" id="clear" hidden aria-label="Clear search">${icon("X")}</button>
          </form>
        </div>
        <div class="picture">${illustration()}</div>
      </div>
    </section>
    <section class="wrap directory" id="projects" aria-labelledby="directory-title">
      <h2 class="sr" id="directory-title">All projects</h2>
      <div class="toolbar js-only">
        <div class="filters" role="group" aria-label="Project categories">
          ${[["all", "All projects"], ...profiles].map(filter).join("\n          ")}
        </div>
        <div class="modes" role="group" aria-label="View">
          <button class="btn" data-size="icon" data-variant="ghost" type="button" aria-label="Grid view" title="Grid view" data-mode="grid" aria-controls="catalog" aria-pressed="true">${icon("LayoutGrid")}</button>
          <button class="btn" data-size="icon" data-variant="ghost" type="button" aria-label="List view" title="List view" data-mode="list" aria-controls="catalog" aria-pressed="false">${icon("List")}</button>
        </div>
      </div>
      <div id="result-info" hidden><span id="results"></span><button type="button" id="reset">Reset filters</button></div>
      <span class="sr" id="status" role="status" aria-live="polite" aria-atomic="true"></span>
      <ul id="catalog" data-mode="grid" role="list">
      ${projects.map(card).join("\n      ")}
      </ul>
      <div class="empty" hidden>
        ${icon("SearchX")}
        <h3>No matching projects</h3>
        <p>Try a different search or category.</p>
        <button type="button" class="btn" data-variant="default" id="reset-empty">Show all projects</button>
      </div>
    </section>
  </main>
  <footer>
    <div class="wrap bar">
      <div class="credit">${brand}<span>by <a href="https://github.com/kyr0">Aron Homberg</a></span></div>
      <nav aria-label="Footer"><a href="projects.json">JSON</a><a href="llms.txt">llms.txt</a><a href="#top">Back to top</a></nav>
    </div>
  </footer>
  <dialog class="dialog" id="about-dialog" aria-labelledby="about-title">
    <article class="dialog-content">
      <form method="dialog"><button class="btn square" data-variant="outline" data-size="icon" aria-label="Close" autofocus>${icon("X")}</button></form>
      <img src="assets/defuss.webp" alt="" width="68" height="68" loading="lazy">
      <h2 class="dialog-title" id="about-title">About defuss</h2>
      <p>defuss is a family of open-source projects by <a href="https://github.com/kyr0">Aron Homberg</a>. It consists of full-stack webdev libraries, developer tools, custom AI models and browser-based inference and web audio libraries.</p>
      <p>The projects work together. For example, <a href="https://search.defuss.org/">defuss-search</a> combines exact matches from <a href="https://lexicalsearch.defuss.org/">lexicalsearch</a> with semantic results from <a href="https://vectorsearch.defuss.org/">vectorsearch</a>.</p>
      <p>Browse ${count} projects here. Each entry links to its website or README and its source code. The npm badges show the latest published versions.</p>
      ${navLink}
    </article>
  </dialog>
</body>
</html>
`;
mkdirSync("docs", { recursive: true });
cpSync("assets", "docs/assets", { recursive: true });
out("CNAME", "defuss.org\n");
out(".nojekyll", "");
out("index.html", html);
out("assets/defuss-LICENSES.txt", notices());
out("style.css", componentStyles() + "\n" + read("src/style.css"));
out("directory.js", directory);
out(
  "projects.json",
  JSON.stringify(
    projects.map(({ slug, category, description, site, repository, source, npm }) => ({
      name: "defuss-" + slug,
      category: categories[category],
      description,
      npm: npm ? "https://www.npmjs.com/package/" + npm : null,
      site,
      repository,
      source,
    })),
    null,
    2,
  ) + "\n",
);
out(
  "llms.txt",
  "# defuss ecosystem\n\n> " +
    summary +
    "\n\n[Project catalog](https://defuss.org/projects.json)\n" +
    profiles
      .map(
        ([key, label]) =>
          "\n## " +
          label +
          "\n\n" +
          projects
            .filter((p) => p.category === key)
            .map(
              (p) =>
                "- [defuss-" +
                p.slug +
                "](" +
                (p.site || p.repository + "#readme") +
                ") — " +
                p.description +
                " [GitHub](" +
                p.repository +
                ")" +
                (p.npm ? " [npm](https://www.npmjs.com/package/" + p.npm + ")" : "") +
                "\n",
            )
            .join(""),
      )
      .join(""),
);
mkdirSync("dist", { recursive: true });
cpSync("docs", "dist", {
  recursive: true,
  filter: (path) => !["docs/CNAME", "docs/.nojekyll"].includes(path),
});
console.log("Generated " + count + " project entries in docs/ and dist/.");
