import { LexicalSearch } from "defuss-lexicalsearch";
import { createLexicalOnlySearch } from "defuss-search/strategies";
import { categories, type Project, type Filters } from "./catalog.ts";

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Index once. Keep the candidate pool large enough to filter AFTER ranking,
// including every match when a whole category or "defuss" is searched.
export function createProjectSearch<T extends Project>(projects: readonly T[]) {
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
  const engine = createLexicalOnlySearch(index, {
    lexical: {
      exact: { fields: ["name", "slug", "words"], caseSensitive: false },
      search: { operator: "all", prefix: true, caseSensitive: false, ranking: "exact-first" },
    },
    defaults: { lexicalCandidates: size, exactCandidates: size, exact: "promote", limit: size },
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
    if (text) {
      const hits = await engine.search(text, { signal });
      // A fully qualified package name acts as a direct lookup.
      const direct = text.startsWith("defuss ") && hits.some((hit) => hit.exact);
      ranked = hits.filter((hit) => !direct || hit.exact).map((hit) => bySlug.get(hit.id)!);
    }
    const visible = group === "all" ? ranked : ranked.filter((p) => p.category === group);
    return { visible, total: ranked.length };
  };
}
