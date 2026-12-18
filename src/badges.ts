import { df$ } from "defuss-query";
import { latestVersion } from "./npm.ts";

type Badge = HTMLAnchorElement;

export function showVersion(badge: Badge, version: string | null) {
  const name = badge.dataset.package;
  const label = version ? name + " v" + version + " on npm" : name + " on npm";
  df$(badge)
    .attr("aria-label", label)
    .attr("title", version ? label : label + " (version unavailable)");
  df$(badge)
    .find(".version")
    .text(version ? "v" + version : "Package");
}

// Morph can remove a card while its request is in flight. Cache by package,
// and always apply the response to the current node with that name.
export function createPackageBadges(catalog: HTMLUListElement) {
  const versions = new Map<string, string | null>();
  const waiting = new Set<string>();
  const active = new Set<string>();
  const concurrency = 4;
  function pump() {
    for (const name of waiting) {
      if (active.size >= concurrency) break;
      waiting.delete(name);
      active.add(name);
      void latestVersion(name)
        .then((version) => {
          versions.set(name, version);
          const card = catalog.ownerDocument.getElementById(name);
          const badge = card?.querySelector<Badge>("[data-package]");
          if (badge && badge.dataset.package === name) showVersion(badge, version);
        })
        .finally(() => {
          active.delete(name);
          pump();
        });
    }
  }

  function enqueue(badge: Badge) {
    const name = badge.dataset.package!;
    if (!active.has(name) && !versions.has(name)) waiting.add(name);
  }

  const observer =
    typeof window.IntersectionObserver === "function"
      ? new window.IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting || !catalog.contains(entry.target)) continue;
              observer?.unobserve(entry.target);
              enqueue(entry.target as Badge);
            }
            pump();
          },
          { rootMargin: "320px 0px" },
        )
      : null;

  function refresh() {
    observer?.disconnect();
    waiting.clear();
    for (const badge of catalog.querySelectorAll<Badge>("a[data-package]")) {
      const name = badge.dataset.package!;
      if (versions.has(name)) showVersion(badge, versions.get(name)!);
      else if (window.navigator.onLine !== false && !active.has(name)) {
        if (observer) observer.observe(badge);
        else enqueue(badge);
      }
    }
    pump();
  }
  window.addEventListener("online", () => {
    for (const [name, value] of versions) if (!value) versions.delete(name);
    refresh();
  });
  return refresh;
}
