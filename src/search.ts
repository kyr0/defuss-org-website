import { LexicalSearch } from "defuss-lexicalsearch";
import type { HybridHit, Retriever } from "defuss-search";
import { createLexicalSemanticTinySearch } from "defuss-search/strategies";
import { categories, type Project, type Filters } from "./catalog.ts";

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// The text ColBERT reads for each project.
export function documents(projects: readonly Project[]) {
  return projects.map((p) => ({
    id: p.slug,
    text: "defuss-" + p.slug + ". " + p.description + " " + p.keywords,
  }));
}

// Word matches decide the list, and ColBERT helps to rank them. Without any, the closest
// projects by meaning stand in, and the page calls them related.
// VERIFIED: next to word matches, ColBERT-only hits were mostly noise ("synth" added
// backplane). The floor for the best hit drops queries such as "pizza recipe". It comes from the 44 probe
// queries of 2026-12-18 and cannot reject every unrelated query, because scores overlap.
const related = { floor: 0.38, margin: 0.03, limit: 6 };

function closest(hits: readonly HybridHit[]) {
  const score = (hit: HybridHit) => hit.signals.vector?.score ?? -1;
  const ranked = hits.toSorted((a, b) => score(b) - score(a));
  const best = score(ranked[0]);
  if (best < related.floor) return [];
  return ranked.filter((hit) => score(hit) >= best - related.margin).slice(0, related.limit);
}

// Index once. Keep the candidate pool large enough to filter AFTER ranking,
// including every match when a whole category or "defuss" is searched.
// Until the model is ready, meaning() is undefined and BM25 ranks alone.
export function createProjectSearch<T extends Project>(
  projects: readonly T[],
  meaning: () => Retriever | undefined = () => undefined,
) {
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const index = new LexicalSearch({
    fields: {
      name: { weight: 6 },
      slug: { weight: 8 },
      words: { weight: 5 },
      category: { weight: 2 },
      keywords: { weight: 3 },
      description: { weight: 1 },
    },
  });
  index.addAll(
    projects.map((p) => ({
      id: p.slug,
      fields: {
        name: normalize("defuss-" + p.slug),
        slug: normalize(p.slug),
        words: normalize(
          p.slug
            .replace(/^(vector|lexical)search$/, "$1 search")
            .replace(/^dataview$/, "data view"),
        ),
        category: normalize(categories[p.category]),
        keywords: normalize(p.keywords),
        description: normalize(p.description),
      },
    })),
  );
  const size = projects.length;
  const engine = createLexicalSemanticTinySearch(index, {
    vector: { retrieve: (query, context) => meaning()?.retrieve(query, context) ?? [] },
    lexical: {
      exact: { fields: ["name", "slug", "words"], caseSensitive: false },
      search: { operator: "all", prefix: true, caseSensitive: false, ranking: "exact-first" },
    },
    defaults: {
      lexicalCandidates: size,
      vectorCandidates: size,
      exactCandidates: size,
      exact: "promote",
      limit: size,
    },
  });
  return async ({ query, group }: Filters, signal?: AbortSignal) => {
    // A pasted project URL and its package name resolve to the same exact field.
    const term = query
      .trim()
      .replace(/^(?:https?:\/\/)?([\w-]+)\.defuss\.org\/?$/i, "defuss-$1")
      .replace(/^(?:https?:\/\/)?github\.com\/kyr0\/(defuss-[\w-]+)(?:\/|#|$).*$/i, "$1");
    const text = normalize(
      term.replace(
        /^(?:https?:\/\/)?(?:www\.)?npmjs\.com\/package\/(defuss-[\w-]+)(?:\/.*)?$/i,
        "$1",
      ),
    );
    let ranked = projects;
    let byMeaning = false;
    if (text) {
      const hits = await (await engine).search(text, { signal });
      // A fully qualified package name acts as a direct lookup.
      const direct = text.startsWith("defuss ") && hits.some((hit) => hit.exact);
      const matches = hits.filter((hit) => (direct ? hit.exact : hit.signals.lexical || hit.exact));
      byMeaning = !matches.length && hits.length > 0;
      ranked = (byMeaning ? closest(hits) : matches).map((hit) => bySlug.get(hit.id)!);
    }
    const visible = group === "all" ? ranked : ranked.filter((p) => p.category === group);
    return { visible, total: ranked.length, related: byMeaning && ranked.length > 0 };
  };
}
