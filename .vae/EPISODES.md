# Episodes

<!-- Newest last. The gate appends FAIL|DONE|FINDING; past 100 entries it trims only its own oldest DONE|FAIL|learned
FINDING (git keeps them). Leads (LESSON, FINDING learn=none) stay until wrap settles them; doctor fails above 30.
Agents append `<UTC ISO> s=<session> LESSON <VAE-DIALECT>` only for a falsified HYPOTHESIS, a dead end, or a root cause.
Session start injects the 3 newest open entries: LESSON, FINDING learn=none, FAIL without a later DONE.
Wrap: EVERY lead becomes a test | .vae/VERIFY.py rule | one MEMORY line with BC, then delete; OR delete BC evidence. -->

2026-12-18T14:48:42Z s=c2b4551f DONE fp=481066087a62 cov=88.9% paths=.github/workflows/verify.yml,.oxfmtrc.json,AGENTS.md,ARCH.md(+39)
2026-12-18T14:48:42Z s=c2b4551f FINDING Makefile:36 learn=test: tests/start.test.ts runs the real make start in a separate checkout and requires the install
2026-12-18T14:48:42Z s=c2b4551f FINDING scripts/serve.ts:30 learn=test: tests/start.test.ts occupies port 8080 and fetches the printed URL; a second test requires failure for a busy PORT
2026-12-18T14:48:42Z s=c2b4551f FINDING tests/start.test.ts:61 learn=none: the corrected assertion is its own guard; stale-log reads have no general mechanical check
2026-12-18T14:48:42Z s=c2b4551f FINDING README.md:17 learn=none: scope of a prose claim is not mechanically checkable
2026-12-18T14:48:42Z s=c2b4551f FINDING ARCH.md:7 learn=none: undefined terms are not mechanically checkable
2026-12-18T14:48:42Z s=c2b4551f FINDING src/illustration.ts:80 learn=none: paint order is visual; the comment states it at the data
2026-12-18T14:56:05Z s=c2b4551f DONE fp=0fd22d8fd8e7 cov=88.9% paths=ARCH.md,README.md,verification/browser-file-20261215.json,verification/browser-file-20261216.json
2026-12-18T14:56:05Z s=c2b4551f FINDING ARCH.md:52 learn=none: prose redundancy and stale wording are not mechanically checkable
2026-12-18T14:56:05Z s=c2b4551f FINDING ARCH.md:54 learn=none: prose redundancy and stale wording are not mechanically checkable
2026-12-18T15:26:29Z s=c2b4551f DONE fp=aa6c49f9f907 cov=88.9% paths=docs/index.html,scripts/build.ts
2026-12-18T15:41:44Z s=c2b4551f DONE fp=00195afd4c86 cov=86.0% paths=ARCH.md,bun.lock,docs/assets/runtime/ort-wasm-simd-threaded.mjs,docs/directory.js(+18)
2026-12-18T15:41:44Z s=c2b4551f FINDING src/navigation.ts:49 learn=test: scripts/e2e.ts requires the related project after the load and again after a reload
2026-12-18T15:41:44Z s=c2b4551f FINDING src/search.ts:34 learn=test: tests/semantic.test.ts requires midi-synth and music-workstation for that query
2026-12-18T15:41:44Z s=c2b4551f FINDING src/search.ts:11 learn=test: tests/search.test.ts requires no word match for a Cyrillic query
2026-12-18T15:41:44Z s=c2b4551f FINDING src/directory.ts:91 learn=none: wording is visual; the loading heading itself is tested
2026-12-18T15:41:44Z s=c2b4551f FINDING bun.lock:19 learn=none: the difference depends on the local Bun version; a frozen install accepts both
2026-12-18T18:04:38Z s=c2b4551f DONE fp=ed36316e9cdd cov=86.3% paths=ARCH.md,docs/semantic.js,scripts/e2e.ts,src/semantic.ts(+1)
