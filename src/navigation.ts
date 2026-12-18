import { createRouter, type PreparedView } from "defuss-dom-router";
import { filterUrl, readFilters, type Filters } from "./catalog.ts";

type Prepare = (state: Filters, signal: AbortSignal) => Promise<PreparedView>;

// Opening the Pages build from disk has no HTTP origin or History API routing.
// The same prepare/commit path still handles searches and category changes.
export function createNavigation(prepare: Prepare) {
  let state = readFilters(location.search);
  let fileRequest: AbortController | undefined;
  async function renderFile() {
    fileRequest?.abort();
    const request = new AbortController();
    fileRequest = request;
    try {
      const view = await prepare(state, request.signal);
      if (!request.signal.aborted) await view.commit();
    } catch (error) {
      if (!request.signal.aborted) throw error;
    }
  }

  const router =
    location.protocol === "file:"
      ? undefined
      : createRouter({
          window,
          basePath: new URL(".", location.href).pathname,
          routes: [
            { id: "directory", path: "/" },
            { id: "index", path: "/index.html" },
          ],
          scroll: "manual",
          prepare: ({ to, signal }) => {
            state = readFilters(to.search);
            return prepare(state, signal);
          },
          onError: (error) => console.error("Directory navigation failed", error.code),
        });
  const ready = router ? router.start() : renderFile();
  function navigate(changes: Partial<Filters>, replace: boolean) {
    state = { ...state, ...changes };
    if (!router) return renderFile();
    return router.navigate(filterUrl(location.href, state), { replace });
  }
  // VERIFIED: the router skips a navigation to the current URL and state. A new state value
  // makes it run the query again, in order with any navigation the visitor starts meanwhile.
  // The value must differ per call, because the browser keeps history state across a reload.
  function refresh() {
    if (!router) return renderFile();
    const href = filterUrl(location.href, state);
    return router.navigate(href, { replace: true, state: { refreshed: Date.now() } });
  }
  return { ready, navigate, refresh };
}
