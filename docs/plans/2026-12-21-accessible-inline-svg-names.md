---
title: Accessible names for inline SVG diagrams
status: active
date: 2026-12-21
---

# Accessible names for inline SVG diagrams

## Ticket

Ticket: [#2 Add accessible names to inline SVG diagrams](https://github.com/cdierkens/mermaid-motion/issues/2)

Problem: inline SVG output has `role="img"` and `aria-roledescription` but no accessible name unless the Mermaid source includes `accTitle`. `mermaid-motion` exposes no explicit naming option in core, render, or remark, so diagrams from the blog enter the accessibility tree unnamed.

Intended outcome: add an explicit `title` option across `animateMermaidSvg`, `renderMermaidMotion`, and `remarkMermaidMotion` that emits a `<title>` and `aria-labelledby` on the root SVG using Mermaid's native pattern. Preserve Mermaid's existing `accTitle`/`accDescr` behavior when no option is passed, keep output unchanged by default, document Markdown authoring through Mermaid syntax, and cover load and scroll modes without adding client JavaScript or browser dependencies.

Done criteria: core, render, and remark tests cover explicit titles, native `accTitle`/`accDescr` preservation and override, escaping, whitespace validation, repeated diagrams, load and scroll modes, and no-title behavior; README documents the option and Mermaid syntax; `pnpm check` passes; both current consumer builds are verified; and no duplicate label references are introduced for repeated diagram ids.

## Scope and non-goals

In scope:

- Add `title?: string` to `MermaidMotionOptions` and validate it through `resolveOptions`.
- Apply the accessible title on the root SVG in `animateMermaidSvg` before serialization, preserving Mermaid `role`, `aria-roledescription`, `<desc>` and `aria-describedby`.
- Pass `title` through `renderMermaidMotion` and the inherited remark plugin options.
- Document Mermaid's native `accTitle:` and `accDescr:` lines for per-diagram Markdown labels, and document explicit `title` precedence.
- Add unit tests in `test/animate.test.ts` and `test/remark.test.ts`, plus README updates.

Out of scope:

- A separate `ariaLabel` option, description option, or custom remark fence-meta syntax.
- Auto-generating titles from diagram source or diagram type.
- Re-titling an SVG that is already animated (`data-mermaid-motion="true"`).
- Changes to consumers, release publishing, or animation scheduling.
- Browser, Playwright, JSDOM, or client JavaScript dependencies.

## Behavior and systems model

Actors: build tooling and Markdown authors using the library directly or through the remark plugin.

Inputs: optional `title: string` supplied in options; optional Mermaid source `accTitle:`/`accDescr:` lines already rendered into SVG; existing root SVG attributes and child elements.

States and transitions:

- **No `title` option:** leave the SVG's accessible naming exactly as Mermaid emitted it and keep current output order unchanged: the motion `<style>` remains prepended first, followed by any native Mermaid `<title>` and `<desc>`, then diagram content. A source with `accTitle`/`accDescr` keeps its `<title>`, `<desc>`, `aria-labelledby`, and `aria-describedby`; a source without them remains unnamed.
- **Non-empty `title` option:** trim and validate the value; reject non-strings, empty strings, and whitespace-only strings with `RangeError`, consistent with numeric option validation. Set the accessible name explicitly and serialize with XML escaping so `&`, `<`, `>`, and quotes remain safe text.
- **Root has an `id`:** use `${rootId}-title` as the title element id, matching Mermaid's native `-title` convention and the blog/remark unique ids. Replace any existing `<title>` elements with one `<title id="${rootId}-title">${title}</title>`, set `aria-labelledby="${rootId}-title"` on the root, and remove any competing `aria-label` or old `aria-labelledby`. Preserve `aria-describedby`, `<desc>`, and all other root attributes. Final root child order is motion `<style>` first, replacement `<title>` second, optional existing `<desc>` next, then remaining diagram children. This keeps the existing prepended-style order and only places the explicit title immediately after it.
- **Root lacks an `id`:** remove all existing `<title>` children, remove `aria-labelledby`, set `aria-label="${title}"` on the root, and do not emit a `<title>` or generate an id. Preserve `aria-describedby`, `<desc>`, and all other root attributes. Final root child order is motion `<style>` first, optional existing `<desc>`, then diagram children.
- **Existing Mermaid `accTitle`/`accDescr` plus explicit option:** the explicit option overrides the existing accessible name while preserving any description (`<desc>`/`aria-describedby`). Removing the old title must not remove the description; final order is motion `<style>`, replacement `<title>`, existing `<desc>`, then diagram children.
- **Repeated diagrams:** `renderMermaidMotion` uses `mm-${sha256(source).slice(0, 12)}` by default and accepts an explicit `id`; two direct render calls for identical source without an explicit `id` therefore share the default root id and, when titled, share the derived title id and `aria-labelledby` reference by construction. Callers repeating identical source in one document must pass distinct explicit `id` values; distinct explicit ids produce distinct root and title ids. The remark plugin gives each fence a unique `id` (`${idPrefix}-${index}`), so repeated fences get distinct root and title ids. Tests pin the default-id coupling and the distinct-explicit-id path.
- **Already animated SVG:** keep the current early return in `animateMermaidSvg`; a later call with a different title does not re-title it.
- **Failure and recovery:** invalid titles fail synchronously with `RangeError` before parsing/serialization mutation; Mermaid render failures keep the remark plugin's contextual error message including the diagram id. No fallback silently drops a provided invalid title.

## Approach and tradeoffs

Use one explicit `title` option that maps to Mermaid 13's native accessible-title pattern: `<title id="${rootId}-title">` plus `aria-labelledby="${rootId}-title"`. This matches the SVG already produced for `accTitle:` and `accDescr:` and avoids introducing a second competing naming API. Add the title logic inside `animateMermaidSvg` so it applies uniformly after Mermaid renders and before any consumer receives inline SVG. `renderMermaidMotion` and `remarkMermaidMotion` inherit the option through their existing option spread, with tests proving the pass-through.

Markdown authors get per-diagram titles from Mermaid's native `accTitle:`/`accDescr:` source lines when no plugin `title` is given; the plugin-level `title` remains available when a single label should apply programmatically. Keeping custom fence-meta parsing out of scope avoids inventing syntax that duplicates Mermaid's own accessibility directives.

Tradeoffs:

- One option is simpler and consistent, but callers who prefer direct `aria-label` control cannot choose it; ticket requires explicit naming and supports the native title pattern.
- Deriving the title id from the root id relies on unique root ids from render/remark; direct callers repeating identical source or reusing an explicit id must pass distinct ids, because the default deterministic id intentionally keeps output deterministic for the same source/title pair. Documentation and tests cover the collision behavior instead of adding a nondeterministic id counter.
- Overriding names removes any pre-existing `aria-label`/`aria-labelledby`, which is predictable for an explicit option but must preserve descriptions and be covered by tests.
- The `aria-label` fallback for idless SVG produces a different markup shape than the id-bound title; this is limited to malformed/foreign SVG input and avoids duplicate label references, and exact output is pinned in tests.
- Keeping the prepended motion `<style>` first and placing an explicit title immediately after it avoids changing no-option output order for Mermaid `accTitle`/`accDescr` sources; tests pin both no-option and explicit child order.

## Decisions

Human decisions from planning round 1 on 2026-12-21:

- Use a single `title?: string` option that emits a `<title>` and `aria-labelledby` on the root, matching Mermaid's native accessibility pattern. Do not add a separate `ariaLabel` option. Reason: one canonical API, less precedence ambiguity, consistent with Mermaid output.
- For Markdown, use Mermaid's native `accTitle:` and `accDescr:` lines for per-diagram labels. Keep the remark plugin's inherited `title` option for programmatic or shared labels, and do not invent custom fence-meta syntax. Reason: Mermaid's syntax already exists and is preserved by the pipeline.
- When both an explicit `title` option and an existing Mermaid `accTitle`/accessible name are present, the explicit option overrides the existing name; when no option is passed, preserve native titles and descriptions untouched. Reason: explicit caller intent wins while default output stays backwards compatible.
- Keep explicit description options out of scope and document existing `accDescr:` support instead. Reason: separate accessible-description API was not requested and native Mermaid support already works.

Agent decisions recorded for visibility:

- Validate `title` in `resolveOptions` with the same `RangeError` failure style as numeric options; trim before storing/emitting and reject whitespace-only values.
- Use `${rootId}-title` for title ids to mirror Mermaid's own `<accTitle>` pattern and keep repeated remark/render diagrams unique through existing explicit id generation; document that repeated direct renders of identical source must pass distinct `id` values.
- Preserve `<desc>`/`aria-describedby` when replacing a title; remove competing `aria-label`/old `aria-labelledby`; keep the motion `<style>` first and insert the replacement title immediately after it, with existing `<desc>` next. Leave no-option output order unchanged.
- For idless roots, emit `aria-label` only with existing `<title>` children removed; never add an id-bound title; keep motion `<style>` first followed by any existing `<desc>`.
- Keep the existing early return for already-animated SVG.

No glossary terms or ADRs were written; the decisions are reversible library API and markup behavior without a new architecture boundary, and no domain terms required glossary entries.

## Rejected alternatives

- **Separate `title` and `ariaLabel` options:** two names for nearly the same accessible-name output creates precedence and documentation ambiguity; a single `title` matching Mermaid's native pattern is smaller.
- **Custom remark fence meta syntax (`title="..."`):** adds parser complexity and duplicates Mermaid's `accTitle:`; native source syntax covers per-diagram labels.
- **Auto-generate accessible names from diagram type/source:** produces noisy or inaccurate names for complex diagrams and cannot replace author-provided meaning.
- **Require consumers to wrap inline SVG in `<img alt>`:** breaks inline styling, scroll-driven CSS and existing consumer integration; the ticket asks for inline accessible names.
- **Add `ariaLabel` or description options now:** not requested; native `accDescr:` covers descriptions, and adding both options expands API surface before demand.
- **Use `aria-label` for all titles:** avoids ids but diverges from Mermaid's own `<title>`/`aria-labelledby` output; reserve it as the idless SVG fallback.

## Repo facts

- `package.json:2-4,30-55`: `mermaid-motion@0.1.0`, `files: ["dist"]`, exports `.`, `./render`, `./remark`, and `prepublishOnly: pnpm check`.
- `src/options.ts:5-24`: `MermaidMotionOptions` has mode, timing, effects, and `respectReducedMotion` only; `ResolvedMermaidMotionOptions` is lines 26-36; `resolveOptions` at lines 69-83 validates numeric values with `RangeError` and enums with `oneOf` (file has 83 lines). No title or label option exists.
- `src/animate.ts:515-529`: `rootStyle` adds motion data attributes and timing CSS variables only. `animateMermaidSvg` is lines 538-570, parses XML via `htmlparser2`, returns unchanged when `data-mermaid-motion="true"` at line 550, currently injects the style with `root.children.unshift(style)` at lines 565-567, and serializes with `dom-serializer`. Existing root SVG attributes come from Mermaid 13. Verified on 2026-12-21 that rendering a source with `accTitle` and `accDescr` through `renderMermaidMotion` currently produces root child order `<style>`, `<title>`, `<desc>`, then diagram groups; no-option output must keep that order.
- `src/render.ts:7-12`: `RenderMermaidMotionOptions` has `id` and `mermaidConfig` only beyond motion options; `defaultMermaidId` is lines 14-16 returning `mm-${sha256(source).slice(0, 12)}`; `renderMermaidMotion` is lines 21-34 and calls `animateMermaidSvg` at line 33 (file has 34 lines).
- `src/remark.ts:8-12`: plugin options extend `RenderMermaidMotionOptions` with `idPrefix` (default `mm`); the plugin spans lines 17-58 and assigns `${idPrefix}-${index}` per diagram. No label/meta parsing exists (file has 58 lines).
- `test/animate.test.ts:35-206`: 12 tests cover load/scroll mode, effects, sequence, state/class/ER, Gantt fallback, reduced motion, idempotency, and option validation. `test/remark.test.ts:9-89`: 4 tests cover deterministic render and remark output/unique ids/errors. Total baseline: 16 tests across 2 files; local `pnpm check` passes on `4f447ca` (typecheck, Vitest 16/16, tsdown build, Prettier).
- Verified on 2026-12-21 with Mermaid 13: plain `flowchart LR; A --> B` emits `role="img"` and `aria-roledescription="flowchart"` but no `<title>` or `aria-label`; `accTitle: Order flow` emits `<title id="${id}-title">Order flow</title>` and `aria-labelledby="${id}-title"`; `accDescr:` emits `<desc id="${id}-desc">` and `aria-describedby="${id}-desc"`; rendering through `renderMermaidMotion` preserves all of those attributes and motion markup.
- `README.md:17-23` documents install, `README.md:25-60` covers remark/Astro and options, `README.md:62-90` covers direct render/animate, and `README.md:92-118` covers options and supported diagrams. No accessibility or `accTitle`/`accDescr` guidance exists.
- Consumer integration state: `dierkens.dev` uses inline remark output on the PokeDojo post; `skills` uses a standalone SVG in `<img alt>`. Current consumer builds are the external compatibility baseline; this ticket does not change either repo.
- No `GLOSSARY.md` or `docs/adr/` exists in this repo. Discovery/plan/report artifacts already exist under `docs/discoveries/`, `docs/plans/` (new here), and `docs/reports/`.

## Slices

### Slice 1: Explicit accessible titles across core, render, remark, and docs

- **Value:** library users can label inline diagrams without Mermaid source changes, and Markdown authors can rely on documented native `accTitle`/`accDescr` plus explicit title overrides.
- **Scope:** update `src/options.ts`, `src/animate.ts`, `src/render.ts` option types/pass-through, `src/remark.ts` option inheritance, `test/animate.test.ts`, `test/remark.test.ts`, and `README.md`. No consumer code, package release, or animation scheduling changes.
- **Behavior and failure paths:** implement all states in the Behavior model: no option preserves native output and current `<style>`-first order; valid `title` emits escaped `<title id="${rootId}-title">` as the first child after the motion `<style>`, followed by any `<desc>`, with `aria-labelledby` and override of old naming while preserving descriptions; missing root id removes existing title children, removes `aria-labelledby`, sets `aria-label` only, preserves descriptions, and emits no title; whitespace-only/non-string title throws `RangeError`; repeated remark diagrams and direct renders with distinct explicit ids get unique root/title ids; identical direct renders with the default id receive duplicate root/title ids by construction and are documented as needing explicit distinct ids; already-animated SVG remains unchanged.
- **Acceptance criteria:** `title` is accepted by core, render, and remark; no-title output preserves Mermaid `accTitle`/`accDescr`, outputs no extra naming nodes, and keeps the current `<style>`, native `<title>`, `<desc>` order; explicit title overrides existing `accTitle` while keeping `accDescr`/`aria-describedby`; explicit title output is `<style>`, replacement `<title>`, optional `<desc>`, then diagram children; title text with `&`, `<`, `>` and quotes serializes safely; idless root emits `aria-label` only with no `<title>` and no `aria-labelledby`; invalid title fails with `RangeError`; both load and scroll mode SVGs retain expected motion attrs and title; two diagrams in one remark tree have distinct root/title ids; two direct renders with distinct explicit ids have distinct title ids; identical-source direct renders with no id assert the documented default-id coupling; README documents `title`, native `accTitle`/`accDescr`, override precedence, unchanged no-option output, and distinct direct ids for repeated diagrams.
- **Verification:**
  - Run `pnpm check` from repo root at the slice commit (typecheck, 16+ Vitest tests, tsdown build, Prettier check).
  - Run a Node smoke check against built `dist/` for plain render, `title` with special characters, and source `accTitle`/`accDescr` preservation.
  - Run `pnpm pack` to a temp path, install the tarball in a clean temp project, and call `renderMermaidMotion` with `title` to verify packaged exports render the accessible title.
  - Run both current consumer builds as baseline from the mermaid-motion repo root: `(cd ../../dierkens.dev && pnpm --filter @dierkens.dev/dierkens.dev build)` and `(cd ../../skills && pnpm docs:build)`; do not modify consumer repos. The sibling checkouts are at `/Users/chris/Code/Personal/dierkens.dev` and `/Users/chris/Code/Personal/skills`.
  - Manual QA after implementation: inspect one inline title SVG in Chrome accessibility tree/DOM and verify the accessible name; check reduced-motion output still shows the diagram and title remains in markup.
- **Docs updates:** README options table adds `title`, remark section documents Mermaid `accTitle:`/`accDescr:` lines as per-diagram labels (immediately after the diagram type line, not frontmatter) and `title` override behavior, direct usage shows a title example and distinct ids for repeated direct renders.
- **Depends on:** None.
- **Rollback or stop:** Revert the slice commit; behavior is pure markup/options. Stop if Mermaid 13 output cannot preserve `accDescr` when replacing a title, if serializer escaping corrupts SVG, if final title/style child order cannot be pinned by tests, or if consumer builds fail.

## Risks and stop points

- **Duplicate title ids:** direct callers repeating identical source with no explicit `id` hit the documented deterministic `mm-${sha256 prefix}` collision, and reusing an explicit root `id` also collides. Mitigate by deriving title ids from root ids, keeping remark ids unique by index, testing both distinct explicit ids and default-id coupling, and documenting distinct explicit ids for repeated direct renders. Stop if a consumer needs repeated identical source in one page and cannot supply distinct ids.
- **Accessible name computation:** `<title>` plus `aria-labelledby` behavior varies across screen readers and browser accessibility trees. Mitigate with XML semantics matching Mermaid native output, explicit precedence rules, and manual accessibility-tree check. Stop if browser verification shows the title is not exposed as the accessible name.
- **Description loss:** replacing existing `<title>` must keep `<desc>` and `aria-describedby`; test source with both `accTitle` and `accDescr` plus explicit `title`.
- **Child ordering:** the motion `<style>` stays first; explicit title insertion must place the replacement `<title>` immediately after `<style>` and before `<desc>`/diagram content, while no-option output keeps the current `<style>`, native `<title>`, `<desc>` order. Tests pin both orders.
- **Escaping and serialization:** labels containing `&`, `<`, `>`, or quotes must be escaped as text, not injected as markup. Stop on malformed XML or double-escaped output.
- **Scope creep:** adding `ariaLabel`, description options, custom fence meta, auto-labeling, or browser dependencies goes beyond this ticket. Keep description docs to native `accDescr` and defer new APIs.
- **Already-animated SVGs:** the existing early return intentionally does not apply a later title; document as out of scope or revisit only if a consumer needs re-titling.

## Open questions

None.
