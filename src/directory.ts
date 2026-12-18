import { createPackageBadges } from "./badges.ts";
import { df$ } from "defuss-query";
import { morph } from "defuss-morph";
import { isCategory, resultLabel, type Filters, type Project } from "./catalog.ts";
import type { Retriever } from "defuss-search";
import { createProjectSearch, documents } from "./search.ts";

interface Card extends Project {
  html: string;
}

function readCard(element: HTMLLIElement): Card {
  const { group, keywords } = element.dataset;
  if (!isCategory(group) || !element.id.startsWith("defuss-") || keywords === undefined) {
    throw new Error("Invalid project card " + element.id);
  }
  return {
    slug: element.id.slice("defuss-".length),
    category: group,
    keywords,
    description: df$(element).find(".card-description").text(),
    html: element.outerHTML,
  };
}

type LoadMeaning = (texts: ReturnType<typeof documents>) => Promise<Retriever>;

export function createDirectory(loadMeaning?: LoadMeaning, onMeaning = () => {}) {
  const catalog = df$<HTMLUListElement>("#catalog");
  const input = df$<HTMLInputElement>("#query")[0];
  const filters = df$<HTMLButtonElement>(".filter");
  const cards = Array.from(catalog.find<HTMLLIElement>(".project"), readCard);
  let meaning: Retriever | undefined;
  let loading = false;
  const search = createProjectSearch(cards, () => meaning);
  const refreshBadges = createPackageBadges(catalog[0]);
  let current: readonly Card[] | undefined;

  function updateClear() {
    df$("#clear").prop("hidden", !input.value);
    df$("#shortcut").prop("hidden", !!input.value);
  }

  // VERIFIED: the first query starts the download. BM25 answers until the model is ready, and
  // keeps answering if it never is.
  function startMeaning() {
    if (!loadMeaning) return;
    const load = loadMeaning;
    loadMeaning = undefined;
    loading = true;
    df$("#finder").data("loading", "true");
    void load(documents(cards))
      .then(
        (retriever) => void (meaning = retriever),
        (error) => console.warn("Semantic search is unavailable", error),
      )
      .finally(() => {
        loading = false;
        df$("#finder").data("loading", "false");
        onMeaning();
      });
  }

  // Prepare an immutable result off the live DOM. The router commits only the
  // latest navigation. Only build-time card markup crosses the HTML boundary.
  async function prepare(state: Filters, signal: AbortSignal) {
    if (state.query.trim()) startMeaning();
    const { visible, total, related } = await search(state, signal);
    const label = resultLabel(state, visible.length, related);
    const previous = current ?? cards;
    const changed =
      previous.length !== visible.length || visible.some((card, i) => previous[i] !== card);
    const html = changed ? visible.map((card) => card.html).join("") : null;
    return {
      commit() {
        if (html !== null) {
          morph(catalog[0], html);
        }
        if (!current || changed) refreshBadges();
        current = visible;
        if (input.value.trim() !== state.query.trim()) input.value = state.query;
        updateClear();
        df$(".count").text(total);
        filters.each((_, button) =>
          df$(button).attr("aria-pressed", String(state.group === button.dataset.group)),
        );
        df$("#results, #status").text(label);
        df$("#result-info").prop("hidden", !visible.length || !state.query.trim());
        df$(".empty h3").text(loading ? "Searching by meaning…" : "No matching projects");
        df$(".empty p").text(
          loading ? "Loading the search model." : "Try a different search or category.",
        );
        df$(".empty").prop("hidden", visible.length !== 0);
        catalog.prop("hidden", visible.length === 0);
      },
    };
  }
  return { input, filters, prepare, updateClear };
}
