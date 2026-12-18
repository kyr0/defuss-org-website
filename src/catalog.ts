export const categories = {
  frontend: "Frontend",
  backend: "Backend",
  data: "Data",
  ai: "AI & Search",
  audio: "Audio",
  tools: "Dev Tools",
} as const;

export type Category = keyof typeof categories;
export type Group = Category | "all";
export type Filters = { group: Group; query: string };
export type Project = {
  slug: string;
  category: Category;
  keywords: string;
  description: string;
};
export const queryLimit = 160;

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && Object.hasOwn(categories, value);
}

export function readFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  const group = params.get("category");
  return {
    group: isCategory(group) ? group : "all",
    query: (params.get("q") ?? "").slice(0, queryLimit).replace(/[\n\r]/g, ""),
  };
}

export function filterUrl(href: string, { group, query }: Filters): string {
  const url = new URL(href);
  if (group === "all") url.searchParams.delete("category");
  else url.searchParams.set("category", group);
  if (query.trim()) url.searchParams.set("q", query.trim());
  else url.searchParams.delete("q");
  return url.href;
}

export function resultLabel({ group, query }: Filters, count: number, related = false): string {
  const scope = group === "all" ? "" : " in " + categories[group];
  const term = query.trim() ? " for “" + query.trim() + "”" : "";
  const noun = (related ? " related" : "") + (count === 1 ? " project" : " projects");
  return count + noun + scope + term;
}
