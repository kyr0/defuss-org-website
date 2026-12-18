# Architecture

## Static output

The [TypeScript generator](scripts/build.ts) validates the project metadata and renders the cards, SVG illustration and JSON-LD. It writes the same directory to [projects.json](docs/projects.json) and [llms.txt](docs/llms.txt). The GitHub Pages build in [docs/](docs/) includes `CNAME` and `.nojekyll`. The generic static build omits those two files.

The [hero illustration](src/illustration.ts) is inline SVG, so it follows the page theme through the custom properties in [style.css](src/style.css). A separate image file could not read those properties and would need one copy per theme. Each of the six tiles around the central stack stands for a category and takes its color from the same `data-group` rule as the cards. The connecting lines use ground-plane coordinates, which keeps them on the isometric grid.

The [bundler](scripts/bundle.ts) uses Bun to compile three browser entries. The inline theme initializer reads the saved preference before paint. The deferred script initializes the directory. The third entry, `semantic.js`, loads on demand. A single classic script also runs when the files are opened from disk.

## UI components and behavior

| Package | Responsibility |
| --- | --- |
| [defuss-shadcn](https://github.com/kyr0/defuss-shadcn) | Card, Badge, Button, Input, Kbd and Dialog. The build includes the six component styles. The directory palette supplies the theme tokens. |
| [defuss-query](https://github.com/kyr0/defuss-query) | Select elements, register handlers and update accessible text, button state, theme and view. |
| [defuss-dom-router](https://github.com/kyr0/defuss-dom-router) | Prepare and commit URL changes at the directory root and `index.html`. Category clicks push history. Typing replaces the current entry. |
| [defuss-search](https://github.com/kyr0/defuss-search) | Rank the catalog with `createLexicalSemanticTinySearch`, which fuses word matches with ColBERT. Promote exact names and support final-token prefixes. |
| [defuss-vectorsearch](https://github.com/kyr0/defuss-vectorsearch) | Download, check, cache and run the small ColBERT model in the browser. |
| [defuss-lexicalsearch](https://github.com/kyr0/defuss-lexicalsearch) | Store the weighted BM25 fields used by defuss-search. |
| [defuss-morph](https://github.com/kyr0/defuss-morph) | Reconcile the list by stable project IDs. Cards retained across a filter change keep their DOM identity. |

The browser reads each generated card once. This keeps the initial page, search index and accessible text in sync without another network request. The search candidate limit covers the full catalog. Category filtering happens after ranking so the global count includes other categories.

The native dialog uses `showModal()` and a form with `method="dialog"`. Component styles come from defuss-shadcn. Its global script would load a second copy of query and morph, so the app binds the controls directly.

## Search by meaning

Word search requires every word of a query to match. It answers `midi` or `OPFS posix` well and finds nothing for `login system`. ColBERT closes that gap. [semantic.ts](src/semantic.ts) encodes the projects and each query into token vectors, and defuss-search compares them.

```mermaid
flowchart LR
    Q["Query"] --> W["Word search (BM25)"]
    Q --> C["ColBERT, once loaded"]
    W --> M{"Any word match?"}
    C --> M
    M -- "yes" --> L["Word matches, ranked by both"]
    M -- "no" --> R["Up to six related projects"]
```

Word matches decide the list when there are any, because projects that only ColBERT suggested next to them were mostly noise. Without a word match the page shows the closest projects and calls them related. If even the best project scores below a floor, as for `pizza recipe`, the result stays empty. The floor cannot reject every unrelated query, because the scores of good and bad queries overlap.

VERIFIED: on 2026-12-18, 34 hand-written queries, mostly paraphrases and some of them German or Spanish, were run through the search. With word search alone, a fitting project reached the top three for 5 of them, with ColBERT for 32. Of ten unrelated queries, five still returned related projects, for example `buy shoes online`. The same 44 queries set the score floor, so these figures are not an independent benchmark.

The first query starts the download, so a visit without a search loads no model code. The page answers with word search until the model is ready, and keeps doing so if the download fails. The search icon pulses in the meantime. Word search also stays alone when the page is opened from disk, when the browser asks to save data and outside a secure context, which the hash check of the model files needs.

| File | Size |
| --- | --- |
| ColBERT model with tokenizer, compressed with Brotli, from Hugging Face | 2.28 MB |
| ONNX Runtime for the CPU | 14.2 MB, or 3.65 MB if the host applies gzip |
| `semantic.js` | 295 kB, or 91 kB with gzip |
| Brotli decoder | 186 kB |

The browser downloads the model from its [Hugging Face repository](https://huggingface.co/kyr0/winzling-embed-SauerkrautLM-MoEdernColBERT-1.5M-weight-space-programming). defuss-vectorsearch pins the revision and checks the hash of each file, so the download cannot change unnoticed. ONNX Runtime and the decoder are code. The build copies them from the locked packages and the site serves them itself, which keeps third-party code off the page.

## Package versions

The initial HTML contains a package link or a link to the source. [The badge controller](src/badges.ts) observes package links within 320 pixels of the viewport and runs at most four requests at a time. This prioritizes visible cards and leaves filtering independent of registry latency. Browsers without IntersectionObserver use the same queue for all visible results.

[The resolver](src/npm.ts) requests the npm registry's `latest` tag first. A 404 ends the lookup. Other failures, invalid responses and five-second timeouts allow one attempt with jsDelivr. The browser sends the package name without credentials or a referrer. It validates the returned version before writing text and the accessible link label. Neither the HTML nor the data exports include release numbers.

Results stay in memory for the current page. After a search changes the list, the controller restores cached versions and applies pending responses only to the matching package. The package link remains available when a version is missing. Going online retries failed lookups. Reloading checks the current tag again.

## Navigation and privacy

HTTP navigation prepares each result with the router's abort signal. A local file has no HTTP origin. It uses the same search and commit functions with an AbortController for superseded requests. The static HTML remains useful when scripting is disabled.

The generator validates slugs, categories and destination URLs, and escapes description and keyword text. Only generated cards enter the morph operation. The result announcement uses a plain text setter. Search runs locally, including the model. Its first download contacts Hugging Face, which sees the request but not the query. Query terms appear in the address bar and may reach the host on reload or when opening a shared URL. Local storage holds the theme and grid or list preference. The Cache API and IndexedDB hold the model files after the first search. The page has no analytics or third-party scripts.

## Verification

Run `make verify` before publishing. The browser tests cover each category, both views, eight widths from 320 to 1600 pixels, keyboard controls, persistence, the About dialog, direct URLs and the local build. The browser reports offline during automated tests so the suite can verify links and fallback labels without contacting either registry. The HTTP run additionally checks history traversal, the two data responses and search by meaning with the real model, including a reload from the browser cache. Unit and browser tests download the model, so they need access to Hugging Face. The optional link audit checks status, content type and origin. It does not exercise external applications.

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
- The search model is [Winzling-reranker](https://huggingface.co/kyr0/winzling-embed-SauerkrautLM-MoEdernColBERT-1.5M-weight-space-programming), based on SauerkrautLM-MoEdernColBERT-1.5M. It uses the Apache License 2.0 and is not part of this repository. It runs on [ONNX Runtime](https://github.com/microsoft/onnxruntime). See [MIT License](assets/ONNX-Runtime-LICENSE.txt).
- Project icons come from [Lucide](https://lucide.dev/). See [icon licenses](assets/Lucide-LICENSE.txt).
- The About dialog uses the [defuss mascot](https://github.com/kyr0/defuss-shadcn/blob/main/docs/images/favicon.webp) from defuss-shadcn. The GitHub symbol follows [defuss-db](https://github.com/kyr0/defuss-db/blob/main/docs/index.html). See [project notices](assets/Project-Notices.txt).
- The layered mark and isometric circuit illustration live in [mark.svg](assets/mark.svg) and [illustration.ts](src/illustration.ts).
