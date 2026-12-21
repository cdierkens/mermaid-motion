---
title: Next highest-impact improvement for mermaid-motion
status: active
date: 2026-12-21
---

# Next highest-impact improvement for mermaid-motion

## Goal and constraints

Product category: a public open-source build-time Mermaid animation library and Markdown/Astro remark plugin that turns diagram source into accessible, self-contained animated SVG without client JavaScript.

Goal: choose the next small unit of work that makes `mermaid-motion` more complete and trustworthy for developers outside this repo while keeping its two current consumers working: `dierkens.dev` inline diagrams and `skills.dierkens.dev` standalone SVG diagrams.

Constraints and context:

- Keep the default output CSS-only with zero client JavaScript and keep Mermaid 13's DOM-free build-time renderer. Do not add a headless browser, Playwright, JSDOM, or a client Mermaid runtime to the package's runtime or build dependencies. Verification may use a locally available browser manually or pure unit assertions; any new dev-only browser tooling needs explicit approval.
- Preserve existing exports and options: `animateMermaidSvg`, `renderMermaidMotion`, `mermaid-motion/remark`, `mode` load/scroll, effects, timing, and reduced-motion handling.
- Node.js 20 or newer, ESM-only, MIT license. `mermaid-motion` is a public GitHub repository at commit `851fed3`. At inspection on 2026-12-21 before writing this discovery, the repo had no `AGENTS.md`, `docs/agents/issue-tracker.md`, or `docs/discoveries/`. Formal issue scanning and ticket capture cannot run until `setup-repo` configures the tracker; read-only GitHub reads reported 0 issues and open PR #1 at access time.
- Discovery only: do not publish packages, create issues, write planning artifacts, or edit code from this discovery.

## Signals observed

- Repo baseline on 2026-12-21: `main` at `851fed3`, two commits (`8982ab7` feature and `851fed3` committed `dist`), CI workflow runs `pnpm check`; local `pnpm check` passed typecheck, 16 Vitest tests across 2 files, tsdown build, and Prettier check.
- Package state: `package.json` is `mermaid-motion@0.1.0` (lines 2-4), declares `files: ["dist"]` (lines 30-32), exports `.`, `./render`, and `./remark` (lines 33-46), and has `prepublishOnly: pnpm check` (lines 47-55). `npm view mermaid-motion` returned E404 on 2026-12-21.
- Both consumers currently pin the GitHub commit instead of an npm release: `dierkens.dev` `apps/dierkens.dev/package.json:23` and `skills` `package.json:47` both use `github:cdierkens/mermaid-motion#851fed374d3bc4e632ccdf4559e76bf0985cdf84`.
- README line 20 tells users `pnpm add -D mermaid-motion`, but no package with that name exists on npm yet. README lines 25-60 cover Astro/remark usage and options; lines 62-90 cover direct render and animate APIs.
- Accessibility evidence: rendering `flowchart LR; A --> B` with `renderMermaidMotion` emits `role="img"`, `aria-roledescription="flowchart"`, and no `aria-label` or `<title>` (checked in Node on 2026-12-21). `src/animate.ts:515-529` sets motion attributes and style variables only; `src/options.ts:6-27`, `src/render.ts:4-13`, and `src/remark.ts:8-12` expose no label or title option. The blog uses inline SVGs from the remark plugin, so they have no accessible name; the skills site wraps its standalone SVG in an `<img>` with alt text.
- Scroll-mode evidence: `scheduleGraph` computes node and edge delays (`src/animate.ts:88-227`) and `applyNode` and `applyEdge` attach `--mm-delay` variables (`src/animate.ts:235-377`). `motionCss` applies those delays in load mode (`src/animate.ts:463-483`), but its scroll override at `src/animate.ts:494-512` changes every animated selector to its own `animation-timeline: view()` with `animation-delay: 0s` and `animation-range: entry 0% entry 100%`. A 2026-12-21 headless Chrome check of the blog post served locally at `http://127.0.0.1:4329/blog/pokedojo-card-search/` found 4 inline SVGs and 167 animations on `ViewTimeline`; the live page check at `https://dierkens.dev/blog/pokedojo-card-search/` confirmed 4 inline SVGs and no Mermaid client script. Scroll mode therefore discards the computed flow delay and reveals each shape by its own viewport entry. That works for vertical rows but horizontal LR diagrams share the same entry position.
- Theming evidence: `dierkens.dev` adds 73 `--mermaid-*` custom property lines in `apps/dierkens.dev/src/styles/global.css:59-151` plus `mermaidConfig: { theme: "base" }` in `astro.config.mjs:25`. The skills site duplicates an explicit 11-key `themeVariables` object in `site/scripts/render-workflow-diagram.ts:19-36`. README mentions passing `mermaidConfig` only in one line (line 60) and has no theming recipe or presets.
- Coverage evidence: `src/animate.ts:379-433` schedules graph elements only for elements with `data-ast` starting `n:` or `e:`; `animateRemaining` at `src/animate.ts:435-461` gives other `data-ast` elements a generic sequential fade. A rendered `timeline` diagram produced 4 `data-mm="generic"` elements and 0 `data-mm="edge"` or `data-mm="node"` elements; a rendered subgraph flowchart produced 3 nodes, 2 edges, and 1 generic `s:S` cluster element; a rendered mindmap produced `data-ast` `n:` elements and 4 `data-mm="node"` pop animations with 0 generic elements. Tests (`test/animate.test.ts:36-186`) cover flowchart, sequence, state, class, ER, and one Gantt fallback; no subgraph/cluster, timeline, pie, or journey coverage is asserted.
- Consumer runtime evidence: the blog migration removed `MermaidLoader` and the direct Mermaid 12 dependency in `dierkens.dev`; current `apps/dierkens.dev/package.json` has no `mermaid` dependency, and a curl check of `https://dierkens.dev/blog/pokedojo-card-search/` on 2026-12-21 found 4 inline motion SVGs and 0 Mermaid client loader markers. The skills docs generator renders a standalone `sdlc-workflow.svg` at build time and uses `<img>`; a 2026-12-21 headless Chrome check showed the image animated on load in the current browser, while the project README documents standalone exports as plain SVG exports.

## Pattern matching

Product category: open-source Mermaid diagram animation and build-time Mermaid rendering tools for Markdown/Astro and web docs.

### 1. animate-mermaid (direct peer)

- **Source:** `https://www.npmjs.com/package/animate-mermaid`, `https://github.com/vkrana-me/animate-mermaid` (README and npm metadata accessed 2026-12-21; npm version 0.3.0, MIT; peerDependencies include `mermaid >=10.9.0` and `react >=17`; README says tested with Mermaid 12 and the devDependency is `mermaid ^12.3.0`).
- **Observed table stakes:** flow-ordered reveal, node/edge effects, pure CSS keyframes, framework adapters and `<animated-mermaid>` web component for Astro/plain HTML, export to animated SVG/GIF/PNG, play/pause/restart/seek/loop/autoplay-on-visible, `prefers-reduced-motion`, a core that the README describes as about 6 KB gzipped, and animated SVG claimed to play in `<img>`. The README provides runnable examples and a local `demo/` workflow via `npm run dev`; no hosted playground URL appears in the observed README/npm metadata.
- **What works well:** flow-order scheduling is the default narrative; the core is about 6 KB gzipped according to the README; it gives authors controls and export options beyond basic reveal.
- **Gaps here:** our package is build-time only with no runtime controls or GIF/PNG export; we require Mermaid 13 and do not have framework wrappers; our README has no demo or recipe for theming.
- **Do not copy:** runtime playback controllers, framework wrappers, and raster export are client/runtime features that would contradict the zero-client-JavaScript core.
- **Differentiation:** build-time rendering with Mermaid 13 DOM-free SVG, no browser dependency, inline remark plugin, and CSS scroll-driven timelines.

### 2. rehype-mermaid and mermaid-isomorphic (adjacent build-time runner)

- **Source:** `https://www.npmjs.com/package/rehype-mermaid` and `https://www.npmjs.com/package/mermaid-isomorphic` (README and npm metadata accessed 2026-12-21; versions 3.0.0 and 3.1.0, MIT).
- **Observed table stakes:** unified/rehype integration, multiple output strategies (`inline-svg`, `img-svg`, `img-png`, `pre-mermaid`), Markdown/unified pipelines with README examples for remark, React, and MDX; no Astro support is documented; Node and browser rendering.
- **What works well:** broad integration surface and explicit rendering strategies let authors choose HTML semantics and asset output.
- **Gaps here:** both require Playwright plus a browser for Node rendering; the output is static with no motion model, scroll timeline, reduced-motion keyframes, or flow-order scheduling.
- **Do not copy:** a Chromium install and browser worker just to produce SVG. Mermaid 13's DOM-free renderer is the main advantage here.
- **Differentiation:** zero-browser build-time output and baked CSS-only motion, with strategies like standalone SVG still available to consumers.

### 3. diagraw (closest baked-SVG peer)

- **Source:** `https://github.com/barmoshe/diagraw` (GitHub README and metadata accessed 2026-12-21; MIT; `npm view diagraw` E404).
- **Observed table stakes:** Mermaid renders to SVG, an engine ranks elements along the diagram flow axis, edges get `pathLength="1"` and draw via `stroke-dashoffset`, nodes fade, and a stylesheet is baked into a self-contained SVG. It also has a scroll-driven mode and a Next.js editor/export app.
- **What works well:** flow-order CSS animation with zero runtime in the exported file, plus explicit documentation of portability limits (`<img>` and GitHub strip/don't animate in their notes).
- **Gaps here:** it is an editor/site-first tool with no npm library or remark plugin; it has no documented Mermaid 13 DOM-free integration; its accessibility/motion documentation does not mention reduced-motion guards in the README excerpt; our package is already a library and Markdown plugin with two consumers.
- **Do not copy:** a Next.js editor shell, hosted onboarding, or GIF/MP4 roadmap baked into the core library.
- **Differentiation:** installable build-time package with a remark entry, Mermaid 13, and CSS scroll-driven support.

### 4. mermaid-animator (interactive viewer peer)

- **Source:** `https://www.npmjs.com/package/mermaid-animator`, `https://github.com/dsablic/mermaid-animator` (README and npm metadata accessed 2026-12-21; npm version 0.9.1, MIT).
- **Observed table stakes:** all Mermaid diagram types, glowing traveling dots, flow scripts with routes and node states, pan/zoom and click-to-inspect, dark/light themes, GIF/WebM/SVG export, ESM/UMD, CLI `--check`.
- **What works well:** explicit sequencing lets authors tell a story with branches and states; interactive inspection is useful for learning a complex diagram.
- **Gaps here:** it is a client-side viewer with JS animation loops and explicit route scripting; no build-time Markdown plugin or zero-JS static output.
- **Do not copy:** flow-script authoring and permanent glow motion; they are a different interaction model and add client runtime.
- **Differentiation:** declarative source in, static animated SVG out, with no viewer or widget runtime.

### 5. pele-animate (adjacent step-through player)

- **Source:** `https://www.npmjs.com/package/pele-animate`, `https://github.com/dkdev24/pele-animate` (README and npm metadata accessed 2026-12-21; npm version 0.19.1, MIT).
- **Observed table stakes:** plain Mermaid source remains valid; author-pinned step order via comments; previous/play/next controls and keyboard shortcuts; icons; reduced-motion cutoff; light and dark themes; supports many Mermaid types.
- **What works well:** readers can step through a diagram at their own pace instead of watching a single pass, and the animation degrades to the finished picture.
- **Gaps here:** it requires Pele plus client DOM and a stylesheet/icon runtime; it is not a build-time renderer or Markdown remark plugin.
- **Do not copy:** icon packs and a player UI in the core package; those are separate interaction features.
- **Differentiation:** no-JS, no-player static embed for documentation, with opt-in controls only if a separate package is justified later.

### Synthesis

- **Cross-comparable table stakes:** Markdown/Astro integration, flow-order narrative, reduced-motion handling, self-contained output, installable package metadata, documentation/demo examples, and theming or dark-mode guidance. Direct animation peers also offer controls/exports, but those are not table stakes for a zero-JS build-time library.
- **Strongest patterns to reuse:** flow-order scheduling from animate-mermaid and diagraw; explicit rendering strategies from rehype-mermaid; clear portability and reduced-motion behavior from diagraw and pele-animate; optional opt-in controls only outside the core.
- **Gaps here relative to peers:** no npm release, no accessible naming option for inline SVG, scroll mode abandons the flow schedule, theming is consumer-specific boilerplate with no documentation or presets, and timeline, journey, gantt, and pie types only receive generic fades.
- **Non-examples:** browser/Playwright rendering dependencies, mandatory client widgets, `view()` timelines that ignore graph order, bundled hosted editors or raster export in the core, and runtime adapters for every framework.
- **Pages not audited:** external playground links, pricing/auth flows, individual GitHub issue trackers, and package release history were not audited. Observations are from README/npm metadata on 2026-12-21; those pages can change.

## Candidates

### 1. Accessible inline SVG naming and titles

- **Outcome:** add explicit `title` and/or `ariaLabel` options through `MermaidMotionOptions`, `renderMermaidMotion`, and the remark plugin; emit a `<title>` or `aria-label`/`aria-labelledby` on the root SVG while preserving the mermaid `role="img"` and `aria-roledescription`; document the option and test both load and scroll output. This gives inline diagrams an accessible name without wrapping them in an extra `<img>`.
- **Evidence:** generated `flowchart LR; A --> B` SVG has `role="img"` and `aria-roledescription="flowchart"` but no aria-label or title (checked in Node on 2026-12-21); no naming option exists in `src/options.ts:6-27`, `src/render.ts:4-13`, or `src/remark.ts:8-12`; `rootStyle` in `src/animate.ts:515-529` only adds motion attrs; README lines 52-60 say the fence becomes inline SVG with no accessible-name guidance. The blog uses inline output, while the skills consumer had to put the SVG in `<img alt>` instead.
- **Impact:** high. Accessible naming is table stakes for public docs and avoids shipping role=img elements with no name to screen readers.
- **Confidence:** high. The gap is directly reproducible in generated output and the fix surface is small.
- **Effort:** small. Options, root attribute/title handling, remark pass-through, tests, and README snippet.
- **Risk:** low. Misplaced title nodes or duplicate IDs are easy to catch; changing default output without an option could affect existing snapshots, so opt-in is safer.
- **Reversibility:** reversible. It is markup and option plumbing in one repo.
- **Unknowns:** whether labels should be required or optional; whether remark should read labels from fence meta or an option callback; whether `<title>` alone or `aria-label` is preferred for inline SVG; how to avoid duplicate ids when diagrams repeat.
- **What would change the ranking:** a consumer confirms it only wraps diagrams in `<img alt>` and never embeds inline; an accessibility audit or screen-reader report raises its priority if it finds another failure.

### 2. Publish to npm and replace Git commit pins

- **Outcome:** publish `mermaid-motion@0.1.0` to npm (after checking ownership and running the package check), add a concise release/install verification, and switch `dierkens.dev` and `skills` from `github:...#851fed3` to a semver dependency. Update README only if the published version or install instructions differ. This release candidate is gated on npm credentials; the smaller README install correction can ship separately (see Alternatives).
- **Evidence:** `npm view mermaid-motion` returned E404 on 2026-12-21; README line 20 instructs `pnpm add -D mermaid-motion`; both consumer package files still pin the Git commit (`dierkens.dev` `apps/dierkens.dev/package.json:23`, `skills` `package.json:47`); `package.json:30-32` declares `files: ["dist"]` and `package.json:54` has `prepublishOnly: pnpm check`. No npm authentication is available in the current shell (`npm whoami` E401).
- **Impact:** high for outside users and reproducibility. It makes the README install command true and removes codeload tarball pins from two lockfiles.
- **Confidence:** high on the gap and package readiness; medium on release timing because auth and semver API stability are external prerequisites.
- **Effort:** small once credentials exist. Publish, tag/verify, bump two package manifests and locks, run both consumer builds.
- **Risk:** medium. An npm release is externally visible and not fully reversible; publishing with an unstable API or broken exports is costly. Keep Git pins until the npm tarball is verified, and publish from the checked commit.
- **Reversibility:** publish itself is constrained by npm policy; dependency switches are reversible. A failed publish can be fixed with a patch version, not removed from consumer lock history.
- **Unknowns:** npm account/token and package ownership; whether 0.1.0 API is stable enough or a release candidate should be used; whether to keep committed `dist` after npm is authoritative; who runs the release action.
- **What would change the ranking:** if npm credentials are unavailable or the owner wants more API validation first, defer behind accessible naming and scroll scheduling; an outside install request raises it.

### 3. Diagram-scoped scroll timeline that preserves flow order

- **Outcome:** make scroll mode use one diagram-level view timeline and compute per-element animation ranges from the same flow schedule used in load mode, so horizontal flowcharts and sequence messages reveal in flow order as the diagram scrolls. Keep the timed fallback when view timelines are unsupported or reduced motion is requested.
- **Evidence:** `scheduleGraph` computes node and edge delays (`src/animate.ts:88-227`) and the apply functions attach `--mm-delay` variables (`src/animate.ts:235-377`). For scroll mode, `src/animate.ts:494-512` replaces those delays with per-selector `animation-timeline: view()`, `animation-delay: 0s`, and `animation-range: entry 0% entry 100%`. A 2026-12-21 headless Chrome check of the blog post observed 4 inline diagrams and 167 `ViewTimeline` animations. For LR flowcharts, nodes and edges share the same vertical entry and receive independent entry progress instead of the topological schedule.
- **Impact:** medium-high. It delivers the advertised “flow-ordered reveal” consistently in the default documented scroll mode rather than only on load.
- **Confidence:** medium-high. The code and measured timeline behavior are direct; the exact CSS named view-timeline range behavior needs cross-browser verification.
- **Effort:** medium. Rework CSS generation to scope a named view timeline, map schedule times to percentages/ranges, add pure unit assertions for the generated ranges, and validate manually in the locally installed Chrome without adding Playwright, a headless browser, or JSDOM to package dependencies; preserve the timed fallback.
- **Risk:** medium. Scroll-driven CSS is newer across browsers; a wrong range can hide diagram parts or finish all motion too early. Use feature detection and keep the timed animation fallback.
- **Reversibility:** reversible. The change is contained in `src/animate.ts` and tests.
- **Unknowns:** whether flow-scrubbed scroll or spatial per-element reveal is preferred for long diagrams; Safari/Firefox named view-timeline behavior; how to handle diagrams already in the initial viewport; whether the same timeline works inside standalone SVG `<img>`.
- **What would change the ranking:** if consumer feedback prefers spatial reveal or the view-timeline API cannot be made reliable, lower it; if a reviewer finds flow order is currently broken for horizontal diagrams, raise it.

### 4. Public docs and demo site with theming recipes

- **Outcome:** add a small static docs/demo site or examples directory showing live animated output for load and scroll modes, an Astro/remark setup, direct render and standalone SVG use, theming with Mermaid 13 `--mermaid-*` custom properties and `themeVariables`, plus reduced-motion and accessibility guidance. Keep the README as the one-screen API reference and link to the demo.
- **Evidence:** repo has README only, no docs site or demo directory; `dierkens.dev` requires 73 `--mermaid-*` lines in `global.css:59-151` plus `mermaidConfig: { theme: "base" }` at `astro.config.mjs:25`; `skills` duplicates an 11-key `themeVariables` object in `site/scripts/render-workflow-diagram.ts:19-36`; README line 60 only says pass `mermaidConfig`; diagraw, mermaid-animator, and pele-animate provide hosted sites/playgrounds or docs, and animate-mermaid provides runnable README examples plus a local demo workflow rather than a hosted URL.
- **Impact:** high for adoption and for reducing consumer-side trial and error; lower immediate code risk.
- **Confidence:** medium. The missing docs/demo and duplicated theming boilerplate are direct; demand from outside users is inferred from the open-source goal and comparable patterns.
- **Effort:** medium. A small static site with inline `mermaid-motion` output, examples, theming tokens, and deploy config; no client runtime needed.
- **Risk:** low. Documentation is reversible and isolated from the library package.
- **Reversibility:** reversible.
- **Unknowns:** where docs should live (GitHub Pages, docs subdomain, README examples first); whether to build the demo with Astro or plain HTML; whether theme presets should be code or only documented recipes; who owns deployment credentials/domain.
- **What would change the ranking:** if the next milestone is a release install or API change, docs can follow; if outside users start filing setup/theme questions, raise it.

### 5. Test the generic fallback and clarify coverage claims

- **Outcome:** add fixtures and regression tests for the existing generic fallback on timeline, journey, pie, and gantt diagrams and for cluster/subgraph behavior (`s:` elements receive generic fades while nodes and edges schedule in flow order). Clarify README lines 108-118 where needed, including that mindmap `n:` nodes already animate through the graph-node path while clusters use generic fades, and pin the current static behavior for shapes without `data-ast`. This candidate does not attempt new per-type scheduling.
- **Evidence:** `src/animate.ts:379-433` handles elements with `data-ast` `n:` as nodes and `e:` as edges; `src/animate.ts:435-461` assigns generic sequential fades to remaining `data-ast` elements; a rendered `timeline` on 2026-12-21 produced 4 generic elements and 0 nodes/edges, a rendered subgraph diagram produced 3 nodes, 2 edges, and 1 generic `s:S` cluster element, and a rendered mindmap produced `data-ast` `n:` elements and 4 node animations with 0 generic elements. README lines 108-118 already documents the generic fade and static unsupported shapes; the gap is missing fixtures and assertions for these cases and no explicit note that mindmap nodes use the graph-node path.
- **Impact:** medium. It makes current behavior predictable and prevents regressions for docs using non-flow types, but neither current consumer needs these types yet.
- **Confidence:** medium. Current behavior is observed; which types users author is unknown.
- **Effort:** small. Fixtures, README wording, and generic-fallback assertions; no new scheduler.
- **Risk:** low. It pins and clarifies existing fallback behavior; it does not change Mermaid-specific flow layout.
- **Reversibility:** reversible.
- **Unknowns:** which diagram types users actually author; whether generic fade is acceptable for non-flow types; whether future Mermaid 13 minor versions keep the same `data-ast` shape for clusters and non-graph types.
- **What would change the ranking:** a consumer adds a timeline/gantt/journey/pie diagram raises it; if scope remains flowcharts and sequences, this can stay deferred.

## Ranking

1. **Accessible inline SVG naming and titles.** Smallest high-confidence gap, directly affects inline users and public docs accessibility, and is reversible. Tradeoff: choose an opt-in API shape that fits remark and direct render without changing existing output unexpectedly.
2. **Publish to npm and replace Git commit pins.** Highest adoption and correctness gap because README already documents an install that 404s on npm and both consumers pin a commit. Tradeoff: requires external credentials and an explicit release gate, and publishing is irreversible.
3. **Diagram-scoped scroll timeline that preserves flow order.** High-value correctness fix for the library's signature scroll feature, with moderate browser-compatibility work. Tradeoff: CSS scroll-driven timelines need cross-browser validation and a fallback.
4. **Public docs and demo site with theming recipes.** Strong adoption multiplier and exposes the repeated theming boilerplate, but is larger and can follow API changes. Tradeoff: hosting/ownership decisions and maintenance surface.
5. **Test the generic fallback and clarify coverage claims.** Useful completeness regression coverage and cleaner documentation, but current consumers only use flowcharts and sequences and the generic fallback already prevents blank output. Tradeoff: it pins fallback behavior instead of expanding scheduling scope.

Immediate small alternative outside the ranking: fix the false README install instruction now as a tiny reversible docs-only change. Replace README line 20's `pnpm add -D mermaid-motion` with a truthful Git-pin install (for example `pnpm add -D github:cdierkens/mermaid-motion#851fed3`) or a clear “not yet on npm” note. It needs no npm credentials and closes the inaccurate instruction while Candidate 2 waits for release approval.

## Duplicates and already-solved work

- Read-only GitHub reads on 2026-12-21 found 0 issues, one open PR #1 Configure Renovate (author `app/renovate`, created 2026-12-21T17:42:55Z, adds `renovate.json`), and remote branch `renovate/configure`. PR #1 is unrelated to every candidate and is excluded as in-progress maintenance. No existing discovery, spec, plan, or shipped code in `mermaid-motion` covers Candidates 1 through 5; the repo has only two commits on `main`. `docs/agents/issue-tracker.md` is absent, so configured tracker operations remain unverified; run `setup-repo` before creating or reading tracker tickets.
- Existing code already covers core load-mode flow scheduling, sequence ordering, effect options, reduced motion, remark rendering, direct rendering, deterministic ids, and dual consumers. Candidate 1 is not covered: no label/title option or output exists. Candidate 2 is not covered: npm returns 404 and both consumers use Git pins; the README correction alternative is also not applied (README line 20 still shows the npm install). Candidate 3 is partial prior art only: scroll mode exists, but it intentionally replaces flow delays with independent `view()` entry timelines. Candidate 4 is partial prior art: README documents options and API, but not theming or a demo site. Candidate 5 is partial prior art: the generic fade is implemented and documented at README lines 108-118, and mindmap nodes already animate through the `n:` node path (4 node animations, 0 generic); the gap is regression fixtures and coverage clarity for timeline, gantt, pie, clusters, and unsupported static shapes.
- `renderMermaidMotion` already accepts `mermaidConfig` and returns a full SVG string, so custom theming and standalone export are possible today; Candidate 4 would document and demonstrate this rather than invent a new renderer. Mermaid 13 and the DOM-free runner are already integrated; do not re-rank a Playwright or Mermaid 12 migration.
- The skills consumer's generator script and the blog's CSS variable block are downstream workarounds, not library fixes; they are excluded from this repo's implementation scope.

## Alternatives and non-goals

- **Client playback controls (play/pause/seek/loop/autoplay-on-visible):** excluded from the CSS-only core; could be a future optional `mermaid-motion/player` entry if demand exists, but not now.
- **GIF, PNG, MP4, or video export:** excluded; requires rasterization/recording and is not a build-time SVG core job. Keep `renderMermaidMotion` string output and let external tools export.
- **Hosted editor or interactive playground with pan/zoom:** excluded; that is a separate app model like diagraw or mermaid-animator.
- **Framework adapters (React, Svelte, Vue, web component, Angular):** excluded until real demand; the remark plugin and direct SVG string cover the two current consumers.
- **Flow scripts, icons, or step-through player UI:** excluded; optional adjacent interactions, not part of static output.
- **Playwright/JSDOM rendering fallback for Mermaid 12:** excluded because Mermaid 13 is the only supported dependency and the DOM-free renderer is the key advantage.
- **Flow-aware scheduling for clusters, subgraphs, and non-graph Mermaid types:** deferred as a separate larger feature because neither current consumer uses it yet and it requires per-type Mermaid 13 AST mapping; Candidate 5 contains only regression fixtures and coverage clarity for the existing generic fallback.
- **Small immediate alternative, correct the README install instruction:** a docs-only edit can replace README line 20's npm command with the current Git pin or a not-yet-published note without waiting for npm credentials. It is not ranked as a strategic unit because it patches a false claim rather than advancing a feature, but it can ship immediately and is reversible.
- **Issue tracker setup itself:** prerequisite for selecting tickets, handled by `setup-repo`, not ranked as a product candidate.

## Assumptions and open questions

- Assumption: the immediate goal is making `mermaid-motion` useful and credible as a public open-source library, not expanding into a hosted player or interactive authoring app. Validation: confirm during H1 selection.
- Assumption: the two current consumers remain the acceptance baseline during small changes; any new option should be backwards compatible. Validation: run both consumer builds when implementing.
- Assumption: npm publication requires the owner's npm login or token; the current shell has no valid npm auth (`npm whoami` returned 401). Validation: owner runs npm login and approves release.
- Assumption: README/npm observations from 2026-12-21 remain representative; comparable pages can change. Validation: recheck live URLs before planning a release or feature comparison.
- Open question: should inline accessibility use an explicit `title`/`ariaLabel` option, derive a label from the Mermaid source, or require consumers to supply their own figure wrapper?
- Open question: should scroll mode be a flow-scrubbed diagram timeline or the current per-element spatial reveal? What should a diagram in the first viewport do?
- Open question: is `0.1.0` the right npm release before or after accessible naming and scroll improvements?
- Open question: which non-flow Mermaid diagram types do either consumer expect next?
- Open question: who owns docs/demo hosting and release credentials if Candidate 2 or Candidate 4 is selected?

## Selection

H1 approved the ranking order on 2026-12-21. Backlog tickets, in approved order:

1. Accessible inline SVG naming and titles: https://github.com/cdierkens/mermaid-motion/issues/2
2. Publish mermaid-motion to npm and replace Git commit pins: https://github.com/cdierkens/mermaid-motion/issues/6
3. Diagram-scoped scroll timeline that preserves flow order: https://github.com/cdierkens/mermaid-motion/issues/4
4. Public docs and demo site with theming recipes: https://github.com/cdierkens/mermaid-motion/issues/5
5. Test the generic fallback and clarify coverage claims: https://github.com/cdierkens/mermaid-motion/issues/3

No stage label is set on these backlog tickets. Planning starts only after a human pulls a ticket into planning.
