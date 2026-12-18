# defuss.org

Browse 37 open-source projects by [Aron Homberg](https://github.com/kyr0). Open [docs/index.html](docs/index.html) directly or serve the same folder over HTTP. The initial HTML contains every project and destination. The site ships its assets locally.

## Development

Bun 1.4.5 builds the TypeScript frontend. Node runs the Playwright installer. Both versions are pinned in [mise.toml](mise.toml). With Bun and Node available, run the following commands.

```sh
make setup
make verify
make start
```

`make start` prints the URL of the preview, by default [127.0.0.1:8080](http://127.0.0.1:8080/). If another program uses port 8080, the server picks a free port. Set `PORT` to require a specific one. `make status` repeats the URL and `make stop` ends the preview.

`make setup` also installs the pinned tools and the Chromium build for `make e2e`. Commands that need the packages install the locked versions themselves when `node_modules/` is missing or `bun.lock` has changed.

| Command | Result |
| --- | --- |
| `make start` | Build the site, serve it in the background and print its URL. |
| `make build` | Generate [docs/](docs/) for GitHub Pages and `dist/` for a generic static host. |
| `make lint` | Check oxlint with warnings denied, oxfmt and strict TypeScript. |
| `make test` | Run Bun tests for the catalog, search, router, DOM and built output. |
| `make coverage` | Report test coverage and write LCOV data to `output/coverage/`. |
| `make e2e` | Check the built site in Chromium and write `output/e2e.json`. |
| `make verify` | Run lint, tests, coverage and browser checks in order. |
| `make metrics` | Measure raw, gzip and Brotli sizes. |
| `make bench` | Time 600 queries over the current local index. |
| `make auditlinks` | Request all unique project and repository URLs over HTTPS. |

By default the browser tests use a temporary loopback HTTP port and test the local file as well. Set `E2E_BASE_URL` to an existing loopback site or to `file:` for the offline suite. Use `CHROMIUM_PATH` for an installed Chromium binary. See [.env.example](.env.example). On a minimal Linux system, Playwright may also require `bun x playwright install-deps chromium`.

## Using the directory

- Press `/`, Ctrl+K or Cmd+K to select the search field. Enter focuses the first result. Escape clears a query.
- Search for `defuss-query` to show a single result, `vector search` to rank both related projects, or `OPFS posix` to find defuss-vfs. Project hostnames, GitHub repository URLs and npm package URLs also work.
- Share a filtered URL such as [the MIDI projects](https://defuss.org/?category=audio&q=midi) on a hosted copy. Category changes support Back and Forward. Theme and view are browser preferences.

The npm badge opens the package page. As a card approaches the viewport, the browser checks the npm registry for the `latest` version and falls back to jsDelivr if the request fails. The version never enters the build. With scripting disabled or no network, the badge shows a package link without a version. The four projects without a public package show a **Source** badge.

See [ARCH.md](ARCH.md) for the roles of the defuss libraries and [the verification policy](.vae/VERIFY.py) for the defuss-vae gates.

## GitHub Pages

The ready-to-publish directory is [docs](docs/). It contains a `CNAME` for `defuss.org` and a `.nojekyll` file. No project subdomain is reassigned by the build.

1. Commit the generated `docs/` folder to the repository designated for the apex site.
2. In that repository, select **Settings**, then **Pages**, then **Deploy from a branch**. Choose the branch containing these files and the **/docs** folder.
3. Set the Pages custom domain to `defuss.org`. Verify ownership and configure the apex DNS record with the DNS provider. Preserve the existing project hostnames. Enable HTTPS after certificate provisioning.

GitHub documents [the publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [apex domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site#configuring-an-apex-domain). The included CNAME file by itself cannot change DNS or enable hosting.

## Sources and updates

[The inventory](sources.json) records the 37 original hostnames and the Auth repository added on 2026-12-16. It distinguishes sites, repository-only projects, and unresolved mappings. [Project data](src/projects.json) contains the edited summaries, search terms, source URLs, and Git blob IDs. Blob IDs refer to file contents at review time. Links follow the project's main branch.

- 30 repositories had Pages enabled and `docs/index.html`. Summaries condense the hero copy. Where the homepage is itself a playable app, its title, description, visible introduction, and README inform the summary.
- Seven repositories had Pages disabled. The primary destination for [auth](https://github.com/kyr0/defuss-auth#readme), [backplane](https://github.com/kyr0/defuss-backplane#readme), [logs](https://github.com/kyr0/defuss-logs#readme), [o11y](https://github.com/kyr0/defuss-o11y#readme), [scheduler](https://github.com/kyr0/defuss-scheduler#readme), [serve](https://github.com/kyr0/defuss-serve#readme), and [vfs](https://github.com/kyr0/defuss-vfs#readme) is the README. Each also has a repository link.
- The supplied `persistence.defuss.org` mapping remains in the inventory. The expected `kyr0/defuss-persistence` repository returned 404 during the review. The domain showed a certificate warning. The directory omits the entry pending a verified source.

[The registry check](verification/npm-20261216.txt) found 33 public packages on 2026-12-16. Set `npm` to the published package name in `src/projects.json`. Use `null` for unpublished names, currently `defuss-container`, `defuss-decide`, `defuss-graph` and `defuss-vae`.

To refresh an entry, review its current introduction, update the description and primary source blob ID in `src/projects.json`, then update `sources.json` if publishing status changes. Use `site: null` for a repository-only project. The build derives the README link. For an inventory change also update the inventory checks in `tests/catalog.test.ts` and `scripts/e2e.ts`. Run `make verify` before committing source and generated files.

## Data exports

The first six items show one project from each category. Every project has a stable fragment such as `#defuss-vectorsearch`.

Machine-readable views are available in [projects.json](docs/projects.json), [llms.txt](docs/llms.txt), and inline JSON-LD. They use the same source as the visible directory.

## Assets

- [Inter](https://github.com/rsms/inter) is a locally hosted Latin subset of the variable font. See [SIL Open Font License](assets/Inter-OFL.txt).
- The package badges use the [npm wordmark](https://github.com/npm/logos) served from [npm.svg](assets/npm.svg).
- Project icons come from [Lucide](https://lucide.dev/). See [icon licenses](assets/Lucide-LICENSE.txt).
- The About dialog uses the [defuss mascot](https://github.com/kyr0/defuss-shadcn/blob/main/docs/images/favicon.webp) from defuss-shadcn. The GitHub symbol follows [defuss-db](https://github.com/kyr0/defuss-db/blob/main/docs/index.html). See [project notices](assets/Project-Notices.txt).
- The layered mark and isometric circuit illustration live in [mark.svg](assets/mark.svg) and [illustration.ts](src/illustration.ts).
