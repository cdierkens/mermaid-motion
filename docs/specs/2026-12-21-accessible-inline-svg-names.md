---
title: Accessible names for inline SVG diagrams
status: superseded
date: 2026-12-21
---

# Accessible names for inline SVG diagrams

## Source

- Ticket: [#2 Add accessible names to inline SVG diagrams](https://github.com/cdierkens/mermaid-motion/issues/2)
- Plan: `docs/plans/2026-12-21-accessible-inline-svg-names.md` (status active, approved 2026-12-21; plan challenge round 3 pass confidence 88)
- Glossary and ADRs: none; no glossary terms or ADRs were written

## Change summary

Add an optional `title` string to the motion options, validate and trim it, and apply it to the root SVG after animation markup is built. For roots with a non-empty `id`, replace existing root `<title>` children with one `<title id="${rootId}-title">${title}</title>` and set `aria-labelledby` while removing a competing `aria-label`; for idless roots, remove root `<title>` children and `aria-labelledby`, set `aria-label`, and do not emit a title or generate an id. Preserve descriptions (`<desc>`/`aria-describedby`), existing `role`/`aria-roledescription`, motion output, and the current no-option child order (`<style>`, native `<title>`, `<desc>`, diagram children). Explicit-title output order is motion `<style>`, replacement `<title>`, optional `<desc>`, diagram children. Document `title`, Mermaid native `accTitle:`/`accDescr:`, and repeated direct-render id guidance.

## Code touchpoints

- `src/options.ts`:
  - Add `readonly title?: string;` to `MermaidMotionOptions` with a doc comment describing accessible title behavior and trimming (lines 5-24).
  - Add `readonly title: string | undefined;` to `ResolvedMermaidMotionOptions` (lines 26-36).
  - Add a local `optionalTitle(value: string | undefined): string | undefined` helper beside `nonNegative`/`oneOf`. Return `undefined` for `undefined`; throw `new RangeError("title must be a non-empty string.")` when the runtime value is not a string or `value.trim().length === 0`; return `value.trim()` otherwise. Use `title: optionalTitle(options.title)` in `resolveOptions` (lines 69-83). This matches existing `RangeError` validation style.
- `src/animate.ts`:
  - Add `function applyAccessibleTitle(root: MotionElement, title: string | undefined): void` near `rootStyle`.
  - If `title === undefined`, return immediately with no DOM mutation.
  - Remove every direct root child where `isTag(child) && child.name === "title"`: `root.children = root.children.filter(...)`.
  - Always `delete root.attribs["aria-labelledby"]` on the explicit-title path.
  - Read `const rootId = root.attribs["id"]?.trim();`. When `rootId` is non-empty: `delete root.attribs["aria-label"]`; set `root.attribs["aria-labelledby"] = \`${rootId}-title\``; create `new Element("title", { id: \`${rootId}-title\` }, [new Text(title)])`; after the existing style is at index 0, insert with `root.children.splice(1, 0, titleElement)` so final order is style, title, optional desc, diagram children.
  - When `rootId` is undefined or empty: set `root.attribs["aria-label"] = title`; do not add a title element or id; final order is style, optional desc, diagram children.
  - Keep `aria-describedby`, `<desc>`, `role`, `aria-roledescription`, and all other root attributes untouched.
  - Call `applyAccessibleTitle(root, resolved.title)` in `animateMermaidSvg` after `root.children.unshift(style)` (current lines 565-567) and before `serialize(doc, { xmlMode: true })` (line 569). Do not change the existing early return for `data-mermaid-motion="true"` at line 550.
- `src/render.ts`: no logic edit required; `RenderMermaidMotionOptions extends MermaidMotionOptions` (lines 7-12) already carries `title`, and `const { id, mermaidConfig, ...motionOptions } = options;` with `animateMermaidSvg(svg, motionOptions)` (lines 25-33) passes it through. Add no `title` extraction or separate handling.
- `src/remark.ts`: no logic edit required; `RemarkMermaidMotionOptions extends RenderMermaidMotionOptions` (lines 8-12), and `...renderOptions` passed to `renderMermaidMotion` (lines 20, 35-38) carries `title`. Keep existing per-fence `id = \`${idPrefix}-${diagramIndex}\`` (line 31). Do not add fence-meta parsing.
- `src/index.ts`: no edit required; options type and `resolveOptions` are already re-exported.
- `test/animate.test.ts`: add the core/animate tests T1-T8 below and extend the existing idempotency test as T9. Keep existing tests green.
- `test/remark.test.ts`: extend the existing unique-ids test as T12 and add T10, T11, T13 below.
- `README.md`: add the `title` row to the Options table (lines 92-104), document Mermaid native `accTitle:`/`accDescr:` placement and `title` override in the Remark/Astro section (after line 52), and show `title` in direct usage plus repeated direct-render id guidance (lines 62-90).
- `dist/`: tracked bundled outputs are rebuilt by `pnpm check` (tsdown) and must be committed because `package.json:30-46` points exports at `dist/` and `docs/agents/release.md` makes the committed `dist/` part of the package release. Expect the animate chunk filename/hash plus `index`, `options`, `remark`, and `render` `.js`/`.d.ts` outputs to change.

## Data and interface shapes

- `MermaidMotionOptions.title?: string` (optional, readonly). Omitted or `undefined` means no change to native accessible naming or child order.
- Runtime validation in `resolveOptions`: non-string values (when called from JavaScript) and strings whose trimmed form is empty throw `RangeError("title must be a non-empty string.")`. Valid strings are stored trimmed in `ResolvedMermaidMotionOptions.title: string | undefined`.
- `RenderMermaidMotionOptions` and `RemarkMermaidMotionOptions` inherit `title`; no additional fields.
- DOM mutation shapes:
  - With root id `example` and explicit `title: "Order flow"`: root gets `aria-labelledby="example-title"`, loses `aria-label` and any old `aria-labelledby`, has root child `<title id="example-title">Order flow</title>`, and root children start `<style>`, `<title>`, optional `<desc>`, then content. `<desc>`, `aria-describedby`, `role`, `aria-roledescription`, `id`, motion attributes, and style variables stay intact.
  - No `title` option: root children start `<style>`, optional native `<title>`, optional native `<desc>`, then content; native `aria-labelledby`/`aria-describedby` and text are unchanged.
  - Idless root with explicit title: root has `aria-label="${title}"`, no `aria-labelledby`, no `<title>` child, no new `id`; existing `<desc>`, `aria-describedby`, and other root attributes remain; child order starts style, optional desc, content.
- Mermaid native output preserved when no title option is passed: `accTitle: Order flow` emits `<title id="${id}-title">Order flow</title>` and `aria-labelledby="${id}-title"`; `accDescr: Orders move...` emits `<desc id="${id}-desc">Orders move...</desc>` and `aria-describedby="${id}-desc"`. `renderMermaidMotion`/`remarkMermaidMotion` currently preserve both through animation; no-option behavior must remain byte-compatible except for existing motion markup.

## Test cases

All test cases are added to `test/animate.test.ts` (T1-T9) and `test/remark.test.ts` (T10-T13). T4, T9, T11, T12 are partly regression pins and may pass before the implementation; the remaining cases must fail before implementation because `title` markup/validation is absent.

1. **T1 core load title markup and order** (`test/animate.test.ts`): render a flowchart with `renderMermaidMotion(flowchartSource, { id: "titled", title: "Order flow", mode: "load" })`. Assert the svg contains `id="titled"`, `role="img"`, `aria-roledescription="flowchart"`, `aria-labelledby="titled-title"`, no `aria-label=`, and exactly one `<title id="titled-title">Order flow</title>`; assert `<style` appears before `<title` and `<title` before `<g`; assert `data-mermaid-motion="true"` and `data-mm-mode="load"` remain. Proves explicit root title, attributes, and final order; fails before implementation because no output title or aria-labelledby exists.
2. **T2 core scroll mode title and timeline preservation** (`test/animate.test.ts`): render the same source with `{ id: "titled-scroll", title: "Scroll flow", mode: "scroll" }`. Assert `data-mm-mode="scroll"`, `@supports (animation-timeline: view())`, `aria-labelledby="titled-scroll-title"`, `<title id="titled-scroll-title">Scroll flow</title>`, and style/title/group order. Proves scroll mode still emits accessible titles without affecting CSS timelines; fails before implementation because title markup is absent.
3. **T3 explicit title overrides native accTitle while preserving accDescr** (`test/animate.test.ts`): render source `flowchart LR\n accTitle: Old title\n accDescr: Old description\n A --> B` with `{ id: "diagram-1", title: "New title" }`. Assert one `<title id="diagram-1-title">New title</title>`, no `Old title`, `aria-labelledby="diagram-1-title"`, `aria-describedby="diagram-1-desc"`, `<desc id="diagram-1-desc">Old description</desc>` preserved, and child order `<style>`, new `<title>`, `<desc>`, `<g>`. Proves override and description preservation; fails before implementation because old title remains and new title is not emitted.
4. **T4 no-option native accessibility and order regression** (`test/animate.test.ts`): render the same source without `title`. Assert `<style>` is first, native `<title id="diagram-1-title">Old title</title>` and `<desc id="diagram-1-desc">Old description</desc>` remain in that order before groups, `aria-labelledby="diagram-1-title"`, `aria-describedby="diagram-1-desc"`, and no extra naming elements. Proves unchanged default output and style-first order; passes before implementation as a regression pin and must stay green.
5. **T5 explicit title escapes markup in title text** (`test/animate.test.ts`): render with `id: "escaped"` and `title: 'Orders & payments <v2> "quoted"'`. Assert the svg contains `aria-labelledby="escaped-title"` and `<title id="escaped-title">Orders &amp; payments &lt;v2&gt; &quot;quoted&quot;</title>` with no raw `<v2>` element or unescaped title markup. Proves XML escaping; fails before implementation because no title is emitted.
6. **T6 idless root uses aria-label only and preserves description** (`test/animate.test.ts`): call `animateMermaidSvg` with `<svg role="img" aria-roledescription="flowchart" aria-label="Old" aria-labelledby="old-title" aria-describedby="old-desc"><title id="old-title">Old</title><desc id="old-desc">Details</desc><g></g></svg>` and `{ title: "Orders & payments" }`. Assert no `id=` on root, `aria-label="Orders &amp; payments"`, no `aria-labelledby=`, no `<title`, `<desc id="old-desc">Details</desc>` and `aria-describedby="old-desc"` preserved, role/roledescription preserved, and final order style then desc then g. Proves exact idless fallback; fails before implementation because old title/label attributes remain and title option is ignored.
7. **T7 title validation and trimming** (`test/animate.test.ts`): assert `animateMermaidSvg("<svg></svg>", { title: "" })`, `{ title: "   " }`, and runtime `{ title: 42 as never }` each throw `RangeError` with message `title must be a non-empty string.`; render `flowchartSource` with `{ id: "trimmed", title: "  Trimmed title  " }` and assert the emitted markup contains `<title id="trimmed-title">Trimmed title</title>` and `aria-labelledby="trimmed-title"` with no surrounding spaces in the title text. Proves validation, trim, and failure path; fails before implementation because options are unvalidated and title is not emitted.
8. **T8 repeated direct renders and explicit ids** (`test/animate.test.ts`): call `renderMermaidMotion(flowchartSource, { title: "Shared" })` twice without `id` and assert both outputs contain the same root id `${defaultMermaidId(flowchartSource)}` and same `aria-labelledby="${defaultMermaidId(flowchartSource)}-title"` (documented default-id coupling); then render with explicit `id: "first"` and `id: "second"` and assert distinct root/title ids (`first-title`, `second-title`) and matching `aria-labelledby` values. Proves default collision characterization and distinct explicit ids; fails before implementation because no title ids are emitted.
9. **T9 already-animated SVG remains unchanged with title option** (`test/animate.test.ts`): extend the existing `returns an already animated SVG unchanged` test to call `const animated = await renderMermaidMotion(flowchartSource, { id: "once" }); expect(animateMermaidSvg(animated, { title: "Ignored" })).toBe(animated);`. Proves early-return behavior; passes before implementation as a regression pin (after type addition) and must stay green.
10. **T10 remark plugin title passes through and overrides native accTitle** (`test/remark.test.ts`): transform a Markdown tree containing a mermaid code fence with source `flowchart LR\n accTitle: Old title\n accDescr: Old description\n A --> B` and plugin options `{ idPrefix: "diagram", title: "Plugin title" }`. Assert emitted HTML contains `id="diagram-0"`, `<title id="diagram-0-title">Plugin title</title>`, `aria-labelledby="diagram-0-title"`, `aria-describedby="diagram-0-desc"`, preserved `<desc id="diagram-0-desc">Old description</desc>`, and style/title/desc order; assert `Old title` is absent. Proves remark option inheritance and override; fails before implementation because plugin title is not applied.
11. **T11 remark preserves native source accessibility without title option** (`test/remark.test.ts`): transform a tree with a mermaid fence containing source `flowchart LR\n accTitle: Native title\n accDescr: Native description\n A --> B` using `remarkMermaidMotion({ idPrefix: "native" })`. Assert `<title id="native-0-title">Native title</title>`, `<desc id="native-0-desc">Native description</desc>`, matching aria attributes, and style-first order. Proves remark no-option preservation; passes before implementation as a regression pin and must stay green.
12. **T12 remark assigns unique title ids to repeated diagrams** (`test/remark.test.ts`): extend the existing `uses unique ids for multiple diagrams` test to pass `{ idPrefix: "d", title: "Shared title" }` with two identical mermaid fences. Assert first diagram has root id `d-0`, title id `d-0-title`, `aria-labelledby="d-0-title"`, and second has `d-1`, `d-1-title`, `aria-labelledby="d-1-title"`; assert both contain `<title` text `Shared title`. Proves unique title references through remark; fails before implementation because title markup is absent.
13. **T13 remark invalid title error includes diagram id** (`test/remark.test.ts`): transform a tree with one mermaid fence using `remarkMermaidMotion({ idPrefix: "bad", title: "   " })`; assert the promise rejects with message containing `mermaid-motion failed to render diagram bad-0: title must be a non-empty string.`. Proves validation errors remain contextual through remark; fails before implementation because whitespace title is not validated and rendering succeeds.

Expected new test counts after implementation: `test/animate.test.ts` 12 existing plus T1-T8 = 20; `test/remark.test.ts` 4 existing plus T10, T11, T13 = 7; total 27 tests.

## Verification commands

- `pnpm check` (from `/Users/chris/Code/Personal/opensource/mermaid-motion`) must pass typecheck, Vitest (27 tests), tsdown build, and Prettier.
- Built output smoke check (`dist/render.js`): `node --input-type=module -e "import { renderMermaidMotion } from './dist/render.js'; const plain = await renderMermaidMotion('flowchart LR\\n A --> B'); const titled = await renderMermaidMotion('flowchart LR\\n A --> B', { id: 'smoke', title: 'Smoke & <test>' }); const native = await renderMermaidMotion('flowchart LR\\n accTitle: Native\\n accDescr: Details\\n A --> B', { id: 'native' }); console.log(/<title[\\s>]/.test(plain), /aria-labelledby=/.test(plain), titled.includes('aria-labelledby=\"smoke-title\"'), titled.includes('<title id=\"smoke-title\">Smoke &amp; &lt;test&gt;</title>'), native.includes('<title id=\"native-title\">Native</title>'), native.includes('aria-labelledby=\"native-title\"'), native.includes('<desc id=\"native-desc\">Details</desc>'), native.includes('aria-describedby=\"native-desc\"'))"` expected `false false true true true true true true` (plain render without title remains unnamed; explicit title escapes special characters; native accTitle/accDescr preservation works).
- Pack/install smoke:
  `tarball=$(pnpm pack --pack-destination /tmp | tail -1); rm -rf /tmp/mm-title-consumer; mkdir -p /tmp/mm-title-consumer; cd /tmp/mm-title-consumer; pnpm init; pnpm add "$tarball"; node --input-type=module -e "import { renderMermaidMotion } from 'mermaid-motion/render'; const svg = await renderMermaidMotion('flowchart LR\\n A --> B', { title: 'Packed title' }); console.log(svg.includes('Packed title'), svg.includes('aria-labelledby'))"` expected `true true`.
- Consumer baseline builds from mermaid-motion root:
  `(cd ../../dierkens.dev && pnpm --filter @dierkens.dev/dierkens.dev build)` and `(cd ../../skills && pnpm docs:build)` expected exit 0; do not edit those repos.
- Manual QA in Chrome after implementation: open an inline titled SVG page, inspect the accessibility tree for the diagram's named image role, confirm the title is exposed, then emulate `prefers-reduced-motion: reduce` and confirm the diagram remains visible with the title markup intact.

## Docs and generated updates

- Update `README.md`:
  - Add `title` to the Options table with default none; describe trim/validation and `<title>` + `aria-labelledby` for roots with an id and `aria-label` for idless roots.
  - In Remark and Astro, show `accTitle:` and `accDescr:` inside the mermaid source immediately after the diagram type line (not in frontmatter), state Mermaid native attributes are preserved when no plugin title is passed, and state explicit plugin `title` overrides them and applies to all fences.
  - In Direct usage, show `title` on `renderMermaidMotion` (and optionally `animateMermaidSvg`); state repeated direct renders of identical source must pass distinct `id` values so root and title ids stay unique.
- No source generated files or package exports change; tracked `dist/` build outputs change on `pnpm check` (tsdown) and must be committed as required by `package.json:30-46` and `docs/agents/release.md`.

## Rollback and stop points

- Rollback: revert the single implementation commit; the change is options, markup insertion, tests, README, and rebuilt tracked `dist/` outputs only, with no storage, migration, or release publication changes.
- Stop and return to planning if: Mermaid 13 output does not preserve `accDescr` when replacing a title; XML serialization corrupts labels or attributes; final child order cannot be pinned to style, title, optional desc, content; consumer baseline builds fail; or a consumer requires re-titling an already animated SVG or different repeated-id behavior.
- Stop before implementation if the approved plan or its challenge reports no longer match `status: active`, pass/proceed, confidence at or above 80, with no missing audits.

## Open gaps

None.
