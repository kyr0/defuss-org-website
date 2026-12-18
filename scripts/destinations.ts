import { isCategory } from "../src/catalog.ts";
import data from "../src/projects.json";

export const projects = data.map((p) => {
  const { category } = p;
  if (
    !isCategory(category) ||
    !/^[a-z0-9-]+$/.test(p.slug) ||
    (p.npm !== null && p.npm !== "defuss-" + p.slug) ||
    p.repository !== "https://github.com/kyr0/defuss-" + p.slug ||
    (p.site !== null && p.site !== "https://" + p.slug + ".defuss.org/")
  ) {
    throw new Error("Invalid project metadata for " + p.slug);
  }
  return { ...p, category };
});

export function isExpectedPage(
  requested: string,
  finalUrl: string,
  status: number,
  contentType: string,
) {
  const final = new URL(finalUrl);
  return (
    status >= 200 &&
    status < 300 &&
    /^text\/html\b/i.test(contentType) &&
    final.origin === new URL(requested).origin
  );
}
