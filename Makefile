# defuss.org • shared local and CI commands
NAME := defuss-org
RUN := exec bun scripts/serve.ts
N ?= 50
export RUN
-include .env
ENV_KEYS := $(shell sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p' .env 2>/dev/null)
ifneq ($(ENV_KEYS),)
export $(ENV_KEYS)
endif
export PATH := $(PATH):$(HOME)/.bun/bin:$(HOME)/.local/share/mise/shims
LOG   = var/log/$(NAME)
PID   = tmp/$(NAME).pid
ALIVE = [ -f $(PID) ] && kill -0 "$$(cat $(PID))" 2>/dev/null
# The address the running server logged, empty until it listens.
URL   = sed -n "s/.* Listening pid=$$(cat $(PID)) url=//p" $(LOG).stdout 2>/dev/null | tail -n 1
# Stamp of the last locked install. It disappears with node_modules, so every verb can restore its packages.
DEPS  = node_modules/.installed
INSTALL = bun install --frozen-lockfile && touch $(DEPS)

.NOTPARALLEL:
.PHONY: build docs typecheck check serve auditlinks format help setup start stop restart status log metrics bench test coverage lint e2e verify
.DEFAULT_GOAL := help

help: ## list the verbs with their usage (default goal)
	@awk -F':.*## ' '/^[a-zA-Z0-9_ -]+:.*## /{printf "  %-12s %s\n", $$1, $$2}' $(firstword $(MAKEFILE_LIST))

setup: ## Install the pinned tools, locked dependencies and Chromium for the tests
	@if command -v mise >/dev/null 2>&1; then mise install; fi
	$(INSTALL)
	@if [ -z "$$CHROMIUM_PATH" ]; then bun x playwright install --only-shell chromium; fi

$(DEPS): package.json bun.lock
	$(INSTALL)

build: $(DEPS) ## Build the complete GitHub Pages site and the static host mirror
	bun run build

docs: build ## Generate docs/ for GitHub Pages

serve: build ## Serve docs/ in the foreground
	bun run serve

# Own process group (setsid, else job control) so stop reaps children too; redirected stdio keeps agent shells from hanging.
start: build ## Serve docs/ in the background, print its URL, log under var/log/
	@mkdir -p var/log tmp
	@if $(ALIVE); then echo "running pid=$$(cat $(PID)) url=$$($(URL))"; exit 0; fi; \
	if command -v setsid >/dev/null 2>&1; then nohup setsid sh -c "$$RUN" >>$(LOG).stdout 2>>$(LOG).stderr </dev/null & \
	else set -m; nohup sh -c "$$RUN" >>$(LOG).stdout 2>>$(LOG).stderr </dev/null & set +m; fi; \
	echo $$! >$(PID); i=0; \
	while $(ALIVE) && [ -z "$$($(URL))" ] && [ $$i -lt 100 ]; do sleep 0.1; i=$$((i+1)); done; \
	if $(ALIVE) && [ -n "$$($(URL))" ]; then echo "running pid=$$(cat $(PID)) url=$$($(URL))"; \
	else echo "not listening, see make log"; exit 1; fi

stop: ## SIGTERM the service group, SIGKILL after 5 s
	@if $(ALIVE); then p=$$(cat $(PID)); kill -s TERM -- -$$p 2>/dev/null || kill -s TERM $$p; \
	i=0; while kill -0 $$p 2>/dev/null && [ $$i -lt 50 ]; do sleep 0.1; i=$$((i+1)); done; \
	kill -s KILL -- -$$p 2>/dev/null || true; fi; rm -f $(PID); echo stopped

restart: stop start ## stop, then start

# LSB codes (make prints them as Error N): 0 running, 1 dead with stale pid, 3 stopped.
status: ## running | dead (stale pid) | stopped, as LSB exit codes
	@if $(ALIVE); then echo "running pid=$$(cat $(PID)) url=$$($(URL))"; \
	elif [ -f $(PID) ]; then echo "dead pid=$$(cat $(PID)); see: make log"; exit 1; \
	else echo stopped; exit 3; fi

log: ## tail stdout and stderr logs (N=50 lines)
	@for f in $(LOG).stdout $(LOG).stderr; do [ -f $$f ] && { echo "== $$f"; tail -n $(N) $$f; }; done; \
	ls $(LOG).* >/dev/null 2>&1 || echo "∅ no logs for $(NAME)"

metrics: build ## Report raw, gzip and Brotli sizes
	bun run metrics

bench: $(DEPS) ##Measure local search on the catalog
	bun run metrics --bench

test: build ## Test source data, generated files, search, routing and DOM updates
	bun run test

coverage: build ## Report coverage and enforce the line threshold
	bun run coverage

typecheck: $(DEPS) ##Check all TypeScript in strict mode
	bun run typecheck

format: $(DEPS) ##Format source and tests
	bun run format

lint: $(DEPS) ##Run oxlint, oxfmt and TypeScript
	bun run lint
	bun run typecheck

e2e: build ## Exercise the built directory in Playwright and write output/e2e.json
	bun run e2e

auditlinks: $(DEPS) ##Check external HTTPS links separately
	bun run auditlinks

verify: lint test coverage e2e ## Run the local and CI gates

check: verify ## Alias for verify
