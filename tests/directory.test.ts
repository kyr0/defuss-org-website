import { test, expect, beforeEach, afterEach } from "bun:test";
import { Window } from "happy-dom";
import { showVersion } from "../src/badges.ts";
import { createDirectory } from "../src/directory.ts";
import { createNavigation } from "../src/navigation.ts";
import { illustration } from "../src/illustration.ts";

const html = await Bun.file("docs/index.html").text();
let browser: Window;
const globals = [
  "window",
  "document",
  "location",
  "localStorage",
  "innerHeight",
  "history",
  "DOMParser",
  "Element",
  "HTMLElement",
  "Node",
  "Document",
  "DocumentFragment",
  "HTMLTemplateElement",
  "SVGElement",
  "HTMLInputElement",
  "CustomEvent",
  "Event",
  "EventTarget",
] as const;
const descriptors = Object.getOwnPropertyDescriptors(globalThis);
beforeEach(() => {
  browser = new Window({
    url: "https://defuss.org/sub/index.html?q=midi&category=audio",
    settings: {
      disableJavaScriptFileLoading: true,
      disableJavaScriptEvaluation: true,
      disableCSSFileLoading: true,
      disableIframePageLoading: true,
      disableComputedStyleRendering: true,
    },
  });
  browser.document.write(html);
  for (const name of globals) {
    Object.defineProperty(globalThis, name, {
      value: browser[name],
      configurable: true,
      writable: true,
    });
  }
});
afterEach(async () => {
  for (const name of globals) {
    const original = descriptors[name];
    if (original) Object.defineProperty(globalThis, name, original);
    else Reflect.deleteProperty(globalThis, name);
  }
  await browser.happyDOM.close();
});

test("The hand-drawn isometric illustration is generated with the page", () => {
  expect(html).toContain(illustration());
});

test("Defuss router, query and morph keep the matching card and restore the catalog", async () => {
  const { document } = browser;
  const directory = createDirectory();
  const catalog = document.getElementById("catalog")!;
  const original = Array.from(catalog.children, (c) => c.id);
  const kept = document.getElementById("defuss-midi-synth")!;
  const navigation = createNavigation(directory.prepare);
  await navigation.ready;
  expect(directory.input.value).toBe("midi");
  expect(catalog.children).toHaveLength(2);
  expect(catalog.firstElementChild).toBe(kept);
  const stale = navigation.navigate({ query: "defuss-va-synth" }, true);
  const latest = navigation.navigate({ query: "defuss-midi-synth" }, true);
  await Promise.all([stale, latest]);
  expect(catalog.children).toHaveLength(1);
  expect(catalog.firstElementChild?.id).toBe("defuss-midi-synth");
  expect(browser.location.search).toContain("q=defuss-midi-synth");
  await navigation.navigate({ group: "frontend" }, false);
  expect(catalog.children).toHaveLength(0);
  expect(catalog.hasAttribute("hidden")).toBe(true);
  expect(document.querySelector(".empty")?.hasAttribute("hidden")).toBe(false);
  await navigation.navigate({ group: "all", query: "" }, true);
  expect(Array.from(catalog.children, (c) => c.id)).toEqual(original);
  expect(document.getElementById("status")?.textContent).toBe(original.length + " projects");
});

test("Search input stays literal in the live announcement", async () => {
  const { document } = browser;
  const { prepare } = createDirectory();
  const query = '<img src=x onerror="bad()">';
  const view = await prepare({ group: "all", query }, new AbortController().signal);
  view.commit();
  const status = document.getElementById("status")!;
  expect(status.textContent).toContain(query);
  expect(status.childElementCount).toBe(0);
});

test("The first query loads the model once, and a failed load keeps word search", async () => {
  const { document } = browser;
  const heading = document.querySelector(".empty h3")!;
  const finder = document.getElementById("finder")!;
  const outcomes = [];
  for (const fails of [false, true]) {
    let finish = () => {};
    let loads = 0;
    let updates = 0;
    const loaded = Promise.withResolvers<void>();
    const directory = createDirectory(
      async (texts) => {
        loads++;
        expect(texts).toHaveLength(document.querySelectorAll(".project").length);
        await new Promise<void>((resolve) => (finish = resolve));
        if (fails) throw new Error("no model");
        return { retrieve: () => [{ id: "auth", score: 0.9 }] };
      },
      () => {
        updates++;
        loaded.resolve();
      },
    );
    const show = async (query: string) => {
      const signal = new AbortController().signal;
      (await directory.prepare({ group: "all", query }, signal)).commit();
    };
    await show("");
    expect(loads).toBe(0);
    await show("login system");
    await show("sign me in");
    expect(loads).toBe(1);
    expect(heading.textContent).toBe("Searching by meaning…");
    expect(finder.getAttribute("data-loading")).toBe("true");
    finish();
    await loaded.promise;
    await show("login system");
    expect(finder.getAttribute("data-loading")).toBe("false");
    expect(updates).toBe(1);
    outcomes.push([document.getElementById("status")!.textContent, heading.textContent]);
    await show("midi");
    expect(document.querySelectorAll(".project")).toHaveLength(2);
    await show("");
  }
  expect(outcomes).toEqual([
    ["1 related project for “login system”", "No matching projects"],
    ["0 projects for “login system”", "No matching projects"],
  ]);
});

test("The TypeScript entry binds theme, view, dialog and keyboard controls", async () => {
  const { document, localStorage } = browser;
  localStorage.setItem("defuss.org.theme", "dark");
  localStorage.setItem("defuss.org.view", "list");
  await import("../src/theme-init.ts");
  await import("../src/main.ts");
  await browser.happyDOM.waitUntilComplete();
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(document.getElementById("catalog")?.getAttribute("data-mode")).toBe("list");
  document.querySelector("button#theme")!.dispatchEvent(new browser.MouseEvent("click"));
  document.querySelector("button[data-mode=grid]")!.dispatchEvent(new browser.MouseEvent("click"));
  expect(localStorage.getItem("defuss.org.theme")).toBe("light");
  expect(localStorage.getItem("defuss.org.view")).toBe("grid");
  document.querySelector("button#about")!.dispatchEvent(new browser.MouseEvent("click"));
  const dialog = document.querySelector("dialog")!;
  expect(dialog.open).toBe(true);
  dialog.dispatchEvent(new browser.MouseEvent("click"));
  expect(dialog.open).toBe(false);
  document.dispatchEvent(new browser.KeyboardEvent("keydown", { key: "/" }));
  const field = document.querySelector("input")!;
  expect(document.activeElement?.id).toBe("query");
  field.dispatchEvent(new browser.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await browser.happyDOM.waitUntilComplete();
  expect(field.value).toBe("");
  expect(document.querySelectorAll(".project")).toHaveLength(5);
  field.value = "defuss-midi-synth";
  field.dispatchEvent(new browser.Event("input"));
  await browser.happyDOM.waitUntilComplete();
  expect(document.querySelectorAll(".project")).toHaveLength(1);
  document
    .querySelector("#finder")!
    .dispatchEvent(new browser.Event("submit", { cancelable: true }));
  await browser.happyDOM.waitUntilComplete();
  expect(document.activeElement?.textContent).toBe("defuss-midi-synth");
});

test("The local-file path cancels stale work and leaves the address untouched", async () => {
  const path = "file:///directory/index.html";
  browser.happyDOM.setURL(path);
  const { prepare } = createDirectory();
  const navigation = createNavigation(prepare);
  await navigation.ready;
  await Promise.all([
    navigation.navigate({ query: "search" }, true),
    navigation.navigate({ query: "defuss-db" }, true),
  ]);
  expect(browser.location.href).toBe(path);
  expect(browser.document.querySelectorAll(".project")).toHaveLength(1);
  expect(browser.document.querySelector(".project")?.id).toBe("defuss-db");
});

test("The npm badge stays usable with or without a resolved version", () => {
  const badge = document.querySelector<HTMLAnchorElement>("#defuss-auth [data-package]")!;
  const url = "https://www.npmjs.com/package/defuss-auth";
  expect(badge.href).toBe(url);
  showVersion(badge, "1.2.3-beta.1");
  expect(badge.querySelector(".version")?.textContent).toBe("v1.2.3-beta.1");
  expect(badge.getAttribute("aria-label")).toBe("defuss-auth v1.2.3-beta.1 on npm");
  expect(badge.href).toBe(url);
  showVersion(badge, null);
  expect(badge.textContent).toBe("Package");
  expect(badge.getAttribute("aria-label")).toBe("defuss-auth on npm");
  expect(badge.title).toContain("version unavailable");
  expect(badge.href).toBe(url);
});
