import { df$ } from "defuss-query";
import { isCategory } from "./catalog.ts";
import { createDirectory } from "./directory.ts";
import { createNavigation } from "./navigation.ts";

function save(key: "view" | "theme", value: string) {
  try {
    localStorage.setItem("defuss.org." + key, value);
  } catch {
    /* Storage is optional for local and private browsing. */
  }
}

const root = document.documentElement;
const theme = df$<HTMLButtonElement>("#theme");
function setTheme(dark: boolean) {
  df$(root).data("theme", dark ? "dark" : "light");
  const label = dark ? "Use light theme" : "Use dark theme";
  theme.attr("aria-label", label).attr("title", label);
  df$('meta[name="theme-color"]').attr("content", dark ? "#0c111c" : "#ffffff");
}
setTheme(root.dataset.theme === "dark");
theme.on("click", () => {
  setTheme(root.dataset.theme !== "dark");
  save("theme", root.dataset.theme!);
});

const dialog = df$<HTMLDialogElement>("#about-dialog");
df$("#about").on("click", () => dialog[0].showModal());
dialog.on("click", (event) => {
  if (event.target === dialog[0]) dialog[0].close();
});

const modes = df$<HTMLButtonElement>("button[data-mode]");
function setMode(mode: "grid" | "list") {
  df$("#catalog").data("mode", mode);
  modes.each((_, button) => df$(button).attr("aria-pressed", String(button.dataset.mode === mode)));
}
modes.on("click", function () {
  const mode = this.dataset.mode === "list" ? "list" : "grid";
  setMode(mode);
  save("view", mode);
});
try {
  if (localStorage.getItem("defuss.org.view") === "list") setMode("list");
} catch {
  /* Grid is the default. */
}

// VERIFIED: the model files are checked with crypto.subtle, which needs a secure context, and
// a page opened from disk cannot fetch them.
// With data saving on, the page stays with word search.
const { connection } = navigator as { connection?: { saveData?: boolean } };
const semantic = location.protocol !== "file:" && window.isSecureContext && !connection?.saveData;
const { input, filters, prepare, updateClear } = createDirectory(
  semantic ? async (texts) => (await import("./semantic.js")).loadMeaning(texts) : undefined,
  () => {
    if (input.value.trim()) pending = navigation.refresh();
  },
);
const navigation = createNavigation(prepare);
let pending = navigation.ready;
function search(reset = false) {
  updateClear();
  pending = navigation.navigate(reset ? { query: "", group: "all" } : { query: input.value }, true);
}
filters.on("click", function () {
  const group = this.dataset.group;
  pending = navigation.navigate(
    { group: isCategory(group) ? group : "all", query: input.value },
    false,
  );
});
df$(input).on("input", () => search());
function clearSearch(reset: boolean) {
  input.value = "";
  search(reset);
  input.focus({ preventScroll: true });
  if (input.getBoundingClientRect().top < 0) input.scrollIntoView({ block: "center" });
}
df$("#clear").on("click", () => clearSearch(false));
df$("#reset, #reset-empty").on("click", () => clearSearch(true));
df$("#finder").on("submit", async (event) => {
  event.preventDefault();
  await pending;
  const first = df$<HTMLAnchorElement>(".project .title-link")[0];
  (first ?? df$<HTMLButtonElement>("#reset-empty")[0]).focus();
});
df$(document).on("keydown", (event) => {
  if (dialog[0].open || event.isComposing || event.altKey || event.defaultPrevented) return;
  const modifier = event.metaKey || event.ctrlKey;
  if (
    (modifier && event.key.toLowerCase() === "k") ||
    (!modifier && event.key === "/" && event.target !== input)
  ) {
    event.preventDefault();
    input.focus();
    input.select();
    const rect = input.getBoundingClientRect();
    if (rect.top < 70 || rect.bottom > innerHeight) input.scrollIntoView({ block: "center" });
  } else if (event.key === "Escape" && event.target === input) {
    event.preventDefault();
    if (input.value) clearSearch(false);
    else input.blur();
  }
});
root.classList.add("js");
