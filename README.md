# mermaid-motion

Build-time animated Mermaid diagrams with CSS. No client JavaScript.

`mermaid-motion` renders [Mermaid](https://mermaid.js.org/) 13 diagrams to deterministic inline SVG during your build, then bakes the motion into the SVG itself. Nodes and edges reveal in flow order for graph diagrams, and messages reveal in order for sequence diagrams.

## Features

- **Flow-ordered reveal:** roots appear first, edges draw toward their target, then the target pops in.
- **Zero client JavaScript:** keyframes, timing, and reduced-motion handling live inside the SVG.
- **Scroll-driven or on load:** use CSS `view()` timelines for progressive reveal on scroll, with a timed on-load fallback in older browsers.
- **Reduced motion aware:** motion only runs under `prefers-reduced-motion: no-preference` by default.
- **Build-time rendering:** powered by Mermaid 13's DOM-free renderer. No headless browser or JSDOM.
- **Plain Markdown and Astro:** the `remark` plugin turns ` ```mermaid ` fences into animated inline SVG.
- **Self-contained output:** works with inline HTML, static site generators, and plain SVG exports. The animations use CSS only.

## Install

```bash
pnpm add -D @dierkens.dev/mermaid-motion
```

Requires Node.js 20 or newer. Mermaid 13 is installed as a dependency.

## Remark and Astro

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import remarkMermaidMotion from "@dierkens.dev/mermaid-motion/remark";

export default defineConfig({
  markdown: {
    remarkPlugins: [
      [remarkMermaidMotion, { mode: "scroll", nodeEffect: "pop" }],
    ],
  },
});
```

````md
```mermaid
flowchart LR
  A[Receive ticket] --> B{Severity?}
  B -->|P1| C[Page on-call]
  B -->|P2| D[Create incident]
  C --> E[Mitigate]
  D --> E
```
````

The fence becomes an inline `<svg>` at build time. You can remove any client-side Mermaid loader from that page.

For per-diagram accessible labels in Markdown, use Mermaid's native `accTitle:` and `accDescr:` lines immediately after the diagram type line, not in frontmatter:

```mermaid
flowchart LR
  accTitle: Order flow
  accDescr: Customers place orders and pay
  A --> B
```

When no `title` option is passed, `mermaid-motion` preserves the native `<title>`, `<desc>`, `aria-labelledby`, and `aria-describedby` output. Passing `title` to the plugin overrides those accessible names for every diagram it renders. Use `accTitle` for individual fences and `title` when one label applies to all diagrams or when calling the API directly.

The plugin accepts every motion option plus:

| Option     | Default | Description                       |
| ---------- | ------- | --------------------------------- |
| `idPrefix` | `"mm"`  | Prefix for generated diagram ids. |

Any remaining render options are passed through, including `id` and `mermaidConfig`.

## Direct usage

Render Mermaid source to an animated SVG string:

```ts
import { renderMermaidMotion } from "@dierkens.dev/mermaid-motion/render";

const svg = await renderMermaidMotion(
  `sequenceDiagram
    participant U as User
    participant S as Server
    U->>S: Request
    S-->>U: Response`,
  { mode: "scroll", title: "Request flow" },
);
```

Repeat direct renders of the same source in one page with distinct `id` values so root and `<title>` ids stay unique. Explicit root ids also reserve the derived `${id}-title` title id, so do not combine `foo` with `foo-title` in one page.

Animate an SVG that Mermaid already rendered:

```ts
import { animateMermaidSvg } from "@dierkens.dev/mermaid-motion";

const animated = animateMermaidSvg(existingMermaidSvg, {
  mode: "load",
  edgeEffect: "draw",
  title: "Order flow",
});
```

`animateMermaidSvg` returns already-animated SVG unchanged, so it is safe to run twice.

## Options

| Option                 | Default  | Description                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`                 | `"load"` | `"load"` runs timed animations on load. `"scroll"` attaches CSS `view()` timelines.                                                                                                                                                                                                                                                                                        |
| `delay`                | `0`      | Initial delay in milliseconds.                                                                                                                                                                                                                                                                                                                                             |
| `stagger`              | `70`     | Extra gap between siblings and sequential messages, in milliseconds.                                                                                                                                                                                                                                                                                                       |
| `nodeDuration`         | `260`    | Node animation duration in milliseconds.                                                                                                                                                                                                                                                                                                                                   |
| `edgeDuration`         | `320`    | Edge animation duration in milliseconds.                                                                                                                                                                                                                                                                                                                                   |
| `labelDuration`        | `220`    | Edge label animation duration in milliseconds.                                                                                                                                                                                                                                                                                                                             |
| `nodeEffect`           | `"pop"`  | `"pop"`, `"fade"`, or `"none"`.                                                                                                                                                                                                                                                                                                                                            |
| `edgeEffect`           | `"draw"` | `"draw"`, `"fade"`, or `"none"`.                                                                                                                                                                                                                                                                                                                                           |
| `respectReducedMotion` | `true`   | Keep motion behind `prefers-reduced-motion: no-preference`.                                                                                                                                                                                                                                                                                                                |
| `title`                | none     | Optional accessible name; must be a non-empty string, trimmed; empty, whitespace-only, or non-string values throw `RangeError`; XML 1.0-invalid characters throw `RangeError("title contains characters that are not valid in XML 1.0.")`; emits `<title>` and `aria-labelledby` with a single-token id, or `aria-label` without an id or when the id contains whitespace. |

Scroll mode uses `animation-timeline: view()` and `animation-range: entry 0% entry 100%`. Browsers without view timelines keep the timed animation. Browsers with reduced motion enabled show the finished diagram immediately.

## Supported diagrams

Graph scheduling covers Mermaid 13 diagrams with `data-ast` node and edge metadata:

- Flowcharts and graphs
- Sequence diagrams
- State diagrams
- Class diagrams
- ER diagrams

Other diagram types get a simple document-order fade for elements with `data-ast` metadata. Unsupported shapes remain static.

## How it works

Mermaid 13 emits plain SVG with stable `data-ast` attributes such as `n:A`, `e:A>B`, `m:U>S`, and `p:U`. `mermaid-motion` reads those, computes a deterministic flow-order schedule, and adds scoped classes, timing variables, and a `<style>` block to the SVG. The browser runs the animation entirely through CSS.

No runtime JavaScript, IntersectionObserver, or Web Animations API is needed.

## Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm format
```

## License

MIT
