# Architecture

## Static output

The [TypeScript generator](scripts/build.ts) validates the project metadata and renders the cards, SVG illustration and JSON-LD. It writes the same directory to [projects.json](docs/projects.json) and [llms.txt](docs/llms.txt). The GitHub Pages build in [docs/](docs/) includes `CNAME` and `.nojekyll`. The generic static build omits those two files.

The [hero illustration](src/illustration.ts) is inline SVG, so it follows the page theme through the custom properties in [style.css](src/style.css). A separate image file could not read those properties and would need one copy per theme. Each of the six tiles around the central stack stands for a category and takes its color from the same `data-group` rule as the cards. The connecting lines use ground-plane coordinates, which keeps them on the isometric grid.

The [bundler](scripts/bundle.ts) uses Bun to compile two browser entries. The inline theme initializer reads the saved preference before paint. The deferred script initializes the directory. A single classic script also runs when the files are opened from disk.

## UI components and behavior

| Package | Responsibility |
| --- | --- |
| [defuss-shadcn](https://github.com/kyr0/defuss-shadcn) | Card, Badge, Button, Input, Kbd and Dialog. The build includes the six component styles. The directory palette supplies the theme tokens. |
| [defuss-query](https://github.com/kyr0/defuss-query) | Select elements, register handlers and update accessible text, button state, theme and view. |
| [defuss-dom-router](https://github.com/kyr0/defuss-dom-router) | Prepare and commit URL changes at the directory root and `index.html`. Category clicks push history. Typing replaces the current entry. |
| [defuss-search](https://github.com/kyr0/defuss-search) | Rank the static catalog with `createLexicalOnlySearch`. Promote exact names and support final-token prefixes. |
| [defuss-lexicalsearch](https://github.com/kyr0/defuss-lexicalsearch) | Store the weighted BM25 fields used by defuss-search. |
| [defuss-morph](https://github.com/kyr0/defuss-morph) | Reconcile the list by stable project IDs. Cards retained across a filter change keep their DOM identity. |

The browser reads each generated card once. This keeps the initial page, search index and accessible text in sync without another network request. The search candidate limit covers the full catalog. Category filtering happens after ranking so the global count includes other categories. The lexical strategy needs no embeddings or model download. Its package declarations and build graph reference defuss-vectorsearch, which is a development dependency.

The native dialog uses `showModal()` and a form with `method="dialog"`. Component styles come from defuss-shadcn. Its global script would load a second copy of query and morph, so the app binds the controls directly.

## Package versions

The initial HTML contains a package link or a link to the source. [The badge controller](src/badges.ts) observes package links within 320 pixels of the viewport and runs at most four requests at a time. This prioritizes visible cards and leaves filtering independent of registry latency. Browsers without IntersectionObserver use the same queue for all visible results.

[The resolver](src/npm.ts) requests the npm registry's `latest` tag first. A 404 ends the lookup. Other failures, invalid responses and five-second timeouts allow one attempt with jsDelivr. The browser sends the package name without credentials or a referrer. It validates the returned version before writing text and the accessible link label. Neither the HTML nor the data exports include release numbers.

Results stay in memory for the current page. After a search changes the list, the controller restores cached versions and applies pending responses only to the matching package. The package link remains available when a version is missing. Going online retries failed lookups. Reloading checks the current tag again.

## Navigation and privacy

HTTP navigation prepares each result with the router's abort signal. A local file has no HTTP origin. It uses the same search and commit functions with an AbortController for superseded requests. The static HTML remains useful when scripting is disabled.

The generator validates slugs, categories and destination URLs, and escapes description and keyword text. Only generated cards enter the morph operation. The result announcement uses a plain text setter. Search runs locally. Query terms appear in the address bar and may reach the host on reload or when opening a shared URL. Local storage holds the theme and grid or list preference. The page has no analytics or third-party scripts.

## Verification

Run `make verify` before publishing. The browser tests cover each category, both views, eight widths from 320 to 1600 pixels, keyboard controls, persistence, the About dialog, direct URLs and the local build. The browser reports offline during automated tests so the suite can verify links and fallback labels without contacting either registry. The HTTP run additionally checks history traversal and the two data responses. The optional link audit checks status, content type and origin. It does not exercise external applications.

The [CI workflow](.github/workflows/verify.yml) runs the same commands and checks that regenerating the site leaves the committed Pages files unchanged. To roll back, restore the previous source and matching Pages files together.
