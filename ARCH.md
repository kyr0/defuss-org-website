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

## Local development

Run `make setup` once for the pinned tools, the packages and Chromium. `make start` serves the site and prints its URL. `make help` lists all commands, and [.env.example](.env.example) describes the optional settings.

## GitHub Pages

This repository publishes [docs/](docs/). The build reassigns no project subdomain.

1. Commit and push the generated `docs/` folder.
2. On GitHub, select **Settings**, then **Pages**, then **Deploy from a branch**. Choose the branch containing these files and the **/docs** folder.
3. Set the Pages custom domain to `defuss.org`. Verify ownership and configure the apex DNS record with the DNS provider. Preserve the existing project hostnames. Enable HTTPS after certificate provisioning.

GitHub documents [the publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [apex domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#configuring-an-apex-domain). The included CNAME file by itself cannot change DNS or enable hosting.

## Sources and updates

[The inventory](sources.json) records the 37 original hostnames and the Auth repository added on 2026-12-16. It distinguishes sites, repository-only projects, and unresolved mappings. [Project data](src/projects.json) contains the edited summaries, search terms, source URLs, and Git blob IDs. Blob IDs refer to file contents at review time. Links follow the project's main branch.

- 30 repositories had Pages enabled and `docs/index.html`. Summaries condense the hero copy. Where the homepage is itself a playable app, its title, description, visible introduction, and README inform the summary.
- Seven repositories had Pages disabled. The primary destination for [auth](https://github.com/kyr0/defuss-auth#readme), [backplane](https://github.com/kyr0/defuss-backplane#readme), [logs](https://github.com/kyr0/defuss-logs#readme), [o11y](https://github.com/kyr0/defuss-o11y#readme), [scheduler](https://github.com/kyr0/defuss-scheduler#readme), [serve](https://github.com/kyr0/defuss-serve#readme), and [vfs](https://github.com/kyr0/defuss-vfs#readme) is the README. Each also has a repository link.
- The supplied `persistence.defuss.org` mapping remains in the inventory. The expected `kyr0/defuss-persistence` repository returned 404 during the review. The domain showed a certificate warning. The directory omits the entry pending a verified source.

The npm registry listed 33 public packages on 2026-12-16. Set `npm` to the published package name in `src/projects.json`. Use `null` for unpublished names, currently `defuss-container`, `defuss-decide`, `defuss-graph` and `defuss-vae`.

To refresh an entry, review its current introduction, update the description and primary source blob ID in `src/projects.json`, then update `sources.json` if publishing status changes. Use `site: null` for a repository-only project. The build derives the README link. For an inventory change also update the inventory checks in `tests/catalog.test.ts` and `scripts/e2e.ts`. Run `make verify` before committing source and generated files.

## Assets

- [Inter](https://github.com/rsms/inter) is a locally hosted Latin subset of the variable font. See [SIL Open Font License](assets/Inter-OFL.txt).
- The package badges use the [npm wordmark](https://github.com/npm/logos) served from [npm.svg](assets/npm.svg).
- Project icons come from [Lucide](https://lucide.dev/). See [icon licenses](assets/Lucide-LICENSE.txt).
- The About dialog uses the [defuss mascot](https://github.com/kyr0/defuss-shadcn/blob/main/docs/images/favicon.webp) from defuss-shadcn. The GitHub symbol follows [defuss-db](https://github.com/kyr0/defuss-db/blob/main/docs/index.html). See [project notices](assets/Project-Notices.txt).
- The layered mark and isometric circuit illustration live in [mark.svg](assets/mark.svg) and [illustration.ts](src/illustration.ts).
