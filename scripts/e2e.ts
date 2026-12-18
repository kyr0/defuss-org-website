import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { startSite } from "./serve.ts";
import { projects } from "./destinations.ts";
import { categories } from "../src/catalog.ts";

const external = process.env.E2E_BASE_URL;
const server = external ? undefined : startSite(0);
const fromDisk = external === "file:";
const localPath = pathToFileURL(resolve("docs/index.html"));
const url = fromDisk ? localPath : new URL(external || server!.url);
assert.ok(
  fromDisk || (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)),
  "Tests require a local HTTP site",
);
const failures: string[] = [];
const widths = [320, 390, 565, 768, 1025, 1152, 1440, 1600];
const names = projects.map((p) => "defuss-" + p.slug);
const packages = projects.flatMap((p) => (p.npm ? [p.npm] : []));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

// The model download is real. Hugging Face redirects to its storage hosts.
const isModelHost = (href: string) => /(^|\.)(huggingface|hf)\.co$/.test(new URL(href).hostname);

function watch(page: Page) {
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") failures.push(msg.text());
  });
  page.on("requestfailed", (req) =>
    failures.push(req.method() + " " + req.url() + " " + req.failure()?.errorText),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) failures.push(String(response.status()) + " " + response.url());
  });
  page.on("request", (req) => {
    const target = new URL(req.url());
    if (target.origin !== url.origin && target.protocol !== "file:" && !isModelHost(target.href))
      failures.push("Non-local request " + target.href);
  });
}

async function checkLayout(page: Page, mode: "grid" | "list") {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready;
      if (!document.fonts.check("16px Inter")) return ["Inter font"];
      const boxes = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".project,.project-heading,.package-badge,.filters,.toolbar,.hero h1,.actions,.tag,.filter",
        ),
      );
      const problems = boxes
        .filter((node) => node.scrollWidth > node.clientWidth + 1)
        .map((node) => node.id || node.className);
      if (document.documentElement.scrollWidth > innerWidth) problems.push("page");
      return problems;
    });
    assert.deepEqual(overflow, [], mode + " at " + width + "px: " + overflow.join(", "));
  }
}

try {
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  watch(staticPage);
  await staticPage.goto(url.href);
  assert.deepEqual(await staticPage.locator(".title-link").allTextContents(), names);
  assert.equal(await staticPage.locator("#finder").isVisible(), false);
  assert.equal(await staticPage.locator(".package-badge").count(), names.length);
  assert.deepEqual(
    await staticPage.locator(".version").allTextContents(),
    packages.map(() => "Package"),
  );
  await staticPage.close();

  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  // Keep CI independent of the public registry. For HTTP, Chromium reports
  // offline to the app while loopback still serves the page and its assets.
  if (fromDisk) await page.context().setOffline(true);
  else {
    const session = await page.context().newCDPSession(page);
    await session.send("Network.overrideNetworkState", {
      offline: true,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  }
  watch(page);
  const modelRequests: string[] = [];
  page.on("request", (req) => {
    const href = req.url();
    if (isModelHost(href) || /\/semantic\.js$|\/assets\/runtime\//.test(href))
      modelRequests.push(href);
  });
  const input = page.getByRole("searchbox");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const titles = page.locator(".title-link");
  const status = async (text: string, timeout = 5000) => {
    await page.waitForFunction(
      (value) => document.getElementById("status")?.textContent === value,
      text,
      { timeout },
    );
  };
  // Leaving the page during the model download would abort its requests.
  const modelSettled = () =>
    page.waitForFunction(
      () => document.getElementById("finder")?.dataset.loading !== "true",
      undefined,
      { timeout: 30_000 },
    );
  await page.goto(url.href);
  await status(names.length + " projects");
  assert.deepEqual(await titles.allTextContents(), names);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  assert.equal(await page.locator(".source-badge").count(), names.length - packages.length);
  assert.deepEqual(
    await page
      .locator("[data-package]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href"))),
    packages.map((name) => "https://www.npmjs.com/package/" + name),
  );
  assert.deepEqual(
    await page.locator(".version").allTextContents(),
    packages.map(() => "Package"),
  );
  await checkLayout(page, "grid");
  assert.equal(modelRequests.length, 0, "The model must not load before the first query");
  await input.fill("login system");
  if (fromDisk) await status("0 projects for “login system”");
  else {
    await status("1 related project for “login system”", 30_000);
    assert.deepEqual(await titles.allTextContents(), ["defuss-auth"]);
    assert.ok(modelRequests.some((href) => href.endsWith("/model_q8.onnx.br")));
    modelRequests.length = 0;
    await page.reload();
    await status("1 related project for “login system”", 30_000);
    const downloads = modelRequests.filter(isModelHost);
    assert.deepEqual(downloads, [], "A reload must take the model from the browser cache");
    await input.fill("pizza recipe");
    await status("0 projects for “pizza recipe”");
    await page.getByRole("heading", { name: "No matching projects" }).waitFor();
  }
  for (const slug of ["auth", "backplane", "vae"]) {
    const name = "defuss-" + slug;
    await input.fill(name);
    await status("1 project for “" + name + "”");
    const badge = page.locator(".package-badge");
    await badge.click({ trial: true });
    const repo = "https://github.com/kyr0/" + name;
    assert.equal(
      await badge.getAttribute("href"),
      slug === "vae" ? repo + "#readme" : "https://www.npmjs.com/package/" + name,
    );
    if (slug === "auth") assert.equal(await titles.getAttribute("href"), repo + "#readme");
  }
  await button("Clear search").click();
  await status(names.length + " projects");
  for (const [key, category] of Object.entries(categories)) {
    await button(category).click();
    if (!fromDisk) await page.waitForURL((link) => link.searchParams.get("category") === key);
    const matches = projects.filter((p) => p.category === key).map((p) => "defuss-" + p.slug);
    await status(matches.length + " projects in " + category);
    assert.deepEqual(await titles.allTextContents(), matches);
  }
  await button("All projects " + names.length).click();
  await status(names.length + " projects");
  await page.keyboard.press("/");
  assert.ok(await input.evaluate((el) => document.activeElement === el));
  await input.pressSequentially("vector search");
  await status("2 projects for “vector search”");
  assert.equal(await titles.first().textContent(), "defuss-vectorsearch");
  await input.press("Enter");
  await page.locator(".title-link:focus").waitFor();
  await page.keyboard.press("Control+k");
  await input.press("Escape");
  await status(names.length + " projects");
  await input.fill("defuss-db");
  await status("1 project for “defuss-db”");
  await button("Audio").click();
  await button("Show all projects").waitFor();
  if (!fromDisk) {
    await page.goBack();
    await status("1 project for “defuss-db”");
    await page.goForward();
    await status("0 projects in Audio for “defuss-db”");
  }
  await button("Show all projects").click();
  await status(names.length + " projects");
  await button("Audio").click();
  await input.fill("midi");
  await status("2 projects in Audio for “midi”");
  await button("List view").click();
  await button("Use dark theme").click();
  if (fromDisk) await page.goto(new URL("index.html?q=midi&category=audio", url).href);
  else await page.reload();
  await status("2 projects in Audio for “midi”");
  await modelSettled();
  assert.equal(await input.inputValue(), "midi");
  assert.equal(await page.locator("#catalog").getAttribute("data-mode"), "list");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await button("Clear search").click();
  await status("5 projects in Audio");
  await input.fill("synth");
  await button("Reset filters").click();
  await status(names.length + " projects");
  await checkLayout(page, "list");
  await page.locator(".package-badge").first().click({ trial: true });
  assert.equal(await page.locator(".package-badge").count(), names.length);
  await button("Grid view").click();
  await button("Use light theme").click();
  await button("About").click();
  await page.getByRole("dialog", { name: "About defuss" }).waitFor();
  await button("Close").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await page.waitForURL((link) => link.hash === "#projects");
  await page.getByRole("link", { name: "Back to top" }).click();
  await page.waitForURL((link) => link.hash === "#top");
  await page.goto(new URL("index.html?q=defuss-query&category=frontend", url).href);
  await status("1 project in Frontend for “defuss-query”");
  assert.equal(await titles.first().textContent(), "defuss-query");
  await modelSettled();
  await input.fill("<script>alert(1)</script>");
  await page.waitForFunction(() =>
    document.getElementById("status")?.textContent?.endsWith("“<script>alert(1)</script>”"),
  );
  assert.equal(await page.locator("#status script").count(), 0);
  if (!fromDisk)
    for (const route of ["projects.json", "llms.txt"]) {
      const res = await page.request.get(new URL(route, url).href);
      assert.ok(res.ok());
      assert.equal(await res.text(), await Bun.file("docs/" + route).text());
    }
  await page.goto(localPath.href);
  await status(names.length + " projects");
  await input.fill("OPFS posix");
  await status("1 project for “OPFS posix”");
  assert.equal(await titles.first().textContent(), "defuss-vfs");
  await button("Clear search").click();
  await status(names.length + " projects");
  assert.deepEqual(failures, []);
  const report = {
    time: new Date().toISOString(),
    mode: fromDisk ? "file" : "http+file",
    chromium: browser.version(),
    projects: names.length,
    categories: Object.keys(categories).length,
    gridAndListWidths: widths,
    checks: [
      "static HTML",
      "offline npm links",
      "source badges",
      "badge pointer targets",
      "Auth README",
      "keyboard",
      "search",
      ...(fromDisk ? [] : ["semantic search", "model cache", "history", "data exports"]),
      "filters",
      "theme",
      "view",
      "dialog",
      "anchors",
      "deep links",
      "local file",
    ],
    failures,
  };
  await Bun.write("output/e2e.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await server?.stop(true);
}
