import { describe, expect, it } from "vitest";

import { animateMermaidSvg } from "../src/index.js";
import { defaultMermaidId, renderMermaidMotion } from "../src/render.js";

const flowchartSource = `flowchart LR
  A[Receive ticket] --> B{Severity?}
  B -->|P1| C[Page on-call]
  B -->|P2| D[Create incident]
  C --> E[Mitigate]
  D --> E`;

const titledSource = `flowchart LR
 accTitle: Old title
 accDescr: Old description
 A --> B`;

function delayFor(svg: string, pattern: RegExp): number {
  const tag = svg.match(pattern)?.[0];
  expect(tag, `expected a tag matching ${pattern}`).toBeDefined();
  const match = tag?.match(/--mm-delay:(\d+)ms/);
  expect(match, `expected --mm-delay in ${tag}`).toBeDefined();
  return Number(match?.[1]);
}

function nodeDelay(svg: string, key: string): number {
  return delayFor(
    svg,
    new RegExp(`<g[^>]*data-ast="n:${key}"[^>]*data-mm="node"[^>]*>`),
  );
}

function edgeDelay(svg: string, id: string): number {
  return delayFor(
    svg,
    new RegExp(`<g[^>]*data-id="${id}"[^>]*data-mm="edge"[^>]*>`),
  );
}

describe("animateMermaidSvg", () => {
  it("is self-contained, flow-ordered, and CSS-only", async () => {
    const svg = await renderMermaidMotion(flowchartSource, { id: "flow" });

    expect(svg).toContain('id="flow"');
    expect(svg).toContain('data-mermaid-motion="true"');
    expect(svg).toContain('data-mm-mode="load"');
    expect(svg).toContain("@keyframes mm-draw");
    expect(svg).toContain("@keyframes mm-pop");
    expect(svg).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(svg).not.toContain("<script");
    expect(svg).toContain("--mm-node-duration:260ms");
    expect(svg).toContain("--mm-edge-duration:320ms");

    const a = nodeDelay(svg, "A");
    const b = nodeDelay(svg, "B");
    const c = nodeDelay(svg, "C");
    const d = nodeDelay(svg, "D");
    const e = nodeDelay(svg, "E");

    expect(a).toBe(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(d).toBeGreaterThanOrEqual(c);
    expect(e).toBeGreaterThan(d);

    const edgeAB = edgeDelay(svg, "L_A_B_0");
    const edgeBC = edgeDelay(svg, "L_B_C_0");
    expect(edgeAB).toBeGreaterThan(a);
    expect(edgeBC).toBeGreaterThan(b);
  });

  it("draws solid edges, fades markers and labels after the edge starts", async () => {
    const svg = await renderMermaidMotion(flowchartSource, { id: "draw" });

    expect((svg.match(/class="mm-draw"/g) ?? []).length).toBe(5);
    expect((svg.match(/pathLength="1"/g) ?? []).length).toBe(5);
    expect((svg.match(/class="marker mm-marker"/g) ?? []).length).toBe(5);
    expect((svg.match(/class="mm-body"/g) ?? []).length).toBe(5);
    expect((svg.match(/data-mm="label"/g) ?? []).length).toBe(2);

    const labelDelay = delayFor(
      svg,
      /<g[^>]*class="edgeLabel"[^>]*data-id="L_B_C_0"[^>]*data-mm="label"[^>]*>/,
    );
    const edgeDelayValue = edgeDelay(svg, "L_B_C_0");
    expect(labelDelay).toBeGreaterThan(edgeDelayValue);
  });

  it("supports fade edges and node effects", async () => {
    const fade = await renderMermaidMotion(flowchartSource, {
      edgeEffect: "fade",
      nodeEffect: "fade",
      id: "fade",
    });
    expect((fade.match(/data-mm="edge-fade"/g) ?? []).length).toBe(5);
    expect(fade).not.toContain('class="mm-draw"');
    expect((fade.match(/data-mm-effect="fade"/g) ?? []).length).toBe(5);

    const none = await renderMermaidMotion(flowchartSource, {
      edgeEffect: "none",
      nodeEffect: "none",
      id: "none",
    });
    expect(none).not.toContain('data-mm="node"');
    expect(none).not.toContain('data-mm="edge"');
    expect(none).not.toContain('data-mm="label"');
  });

  it("switches to scroll-driven timelines only in scroll mode", async () => {
    const load = await renderMermaidMotion(flowchartSource, { id: "load" });
    expect(load).not.toContain("animation-timeline:view()");

    const scroll = await renderMermaidMotion(flowchartSource, {
      id: "scroll",
      mode: "scroll",
    });
    expect(scroll).toContain('data-mm-mode="scroll"');
    expect(scroll).toContain("@supports (animation-timeline: view())");
    expect(scroll).toContain("animation-timeline:view()");
    expect(scroll).toContain("animation-range:entry 0% entry 100%");
  });

  it("respects reduced motion unless opted out", async () => {
    const guarded = await renderMermaidMotion(flowchartSource, { id: "r1" });
    expect(guarded).toContain("@media (prefers-reduced-motion: no-preference)");

    const unguarded = await renderMermaidMotion(flowchartSource, {
      id: "r2",
      respectReducedMotion: false,
    });
    expect(unguarded).not.toContain(
      "@media (prefers-reduced-motion: no-preference)",
    );
  });

  it("animates sequence participants and messages in order", async () => {
    const svg = await renderMermaidMotion(
      `sequenceDiagram
  participant U as User
  participant S as Server
  U->>S: Request
  S-->>U: Response`,
      { id: "sequence" },
    );

    expect(svg).toContain('data-mm="participant"');
    expect((svg.match(/data-mm="participant"/g) ?? []).length).toBe(2);
    expect(
      (svg.match(/class="messageText mm-message-text"/g) ?? []).length,
    ).toBe(2);
    expect((svg.match(/class="[^"]*mm-message-line-draw/g) ?? []).length).toBe(
      1,
    );
    expect((svg.match(/class="[^"]*mm-message-line-fade/g) ?? []).length).toBe(
      1,
    );
    expect((svg.match(/class="[^"]*mm-message-arrow/g) ?? []).length).toBe(2);

    const first = delayFor(
      svg,
      /<g[^>]*class="message"[^>]*data-id="m:U[^"]*"[^>]*data-mm="message"[^>]*>/,
    );
    const second = delayFor(
      svg,
      /<g[^>]*class="message"[^>]*data-id="m:S[^"]*"[^>]*data-mm="message"[^>]*>/,
    );
    expect(second).toBeGreaterThan(first);
  });

  it.each([
    [
      "stateDiagram-v2",
      "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running: start\n  Running --> Idle: stop",
    ],
    ["classDiagram", "classDiagram\n  class Order\n  Order --> Payment"],
    ["erDiagram", "erDiagram\n  CUSTOMER ||--o{ ORDER : places"],
  ])("handles %s", async (_name, source) => {
    const svg = await renderMermaidMotion(source);
    expect(svg).toContain('data-mermaid-motion="true"');
    expect(svg).toContain('data-mm="node"');
    expect(svg).toContain("mm-draw");
  });

  it("falls back to a light stagger for other diagram types", async () => {
    const svg = await renderMermaidMotion(
      "gantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section A\n  Task 1: 2024-01-01, 3d",
      { id: "gantt" },
    );
    expect(svg).toContain('data-mm="generic"');
    expect(svg).toContain("--mm-delay:0ms");
  });

  it("returns an already animated SVG unchanged", async () => {
    const svg = await renderMermaidMotion(flowchartSource, { id: "once" });
    expect(animateMermaidSvg(svg)).toBe(svg);
    expect(animateMermaidSvg(svg, { title: "Ignored" })).toBe(svg);
  });

  it("adds an explicit title with aria-labelledby and style-first order", async () => {
    const svg = await renderMermaidMotion(flowchartSource, {
      id: "titled",
      mode: "load",
      title: "Order flow",
    });

    expect(svg).toContain('id="titled"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-roledescription="flowchart"');
    expect(svg).toContain('aria-labelledby="titled-title"');
    expect(svg).not.toContain("aria-label=");
    expect(svg.match(/<title\b/g)).toHaveLength(1);
    expect(svg).toContain('<title id="titled-title">Order flow</title>');
    const styleIndex = svg.indexOf("<style");
    const titleIndex = svg.indexOf('<title id="titled-title">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(groupIndex).toBeGreaterThan(titleIndex);
    expect(svg).toContain('data-mermaid-motion="true"');
    expect(svg).toContain('data-mm-mode="load"');
  });

  it("adds an explicit title in scroll mode while preserving timeline CSS", async () => {
    const svg = await renderMermaidMotion(flowchartSource, {
      id: "titled-scroll",
      mode: "scroll",
      title: "Scroll flow",
    });

    expect(svg).toContain('data-mm-mode="scroll"');
    expect(svg).toContain("@supports (animation-timeline: view())");
    expect(svg).toContain('aria-labelledby="titled-scroll-title"');
    expect(svg).toContain(
      '<title id="titled-scroll-title">Scroll flow</title>',
    );
    const styleIndex = svg.indexOf("<style");
    const titleIndex = svg.indexOf('<title id="titled-scroll-title">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(groupIndex).toBeGreaterThan(titleIndex);
  });

  it("overrides native accTitle while preserving accDescr and order", async () => {
    const svg = await renderMermaidMotion(titledSource, {
      id: "diagram-1",
      title: "New title",
    });

    expect(svg.match(/<title\b/g)).toHaveLength(1);
    expect(svg).toContain('<title id="diagram-1-title">New title</title>');
    expect(svg).not.toContain("Old title");
    expect(svg).toContain('aria-labelledby="diagram-1-title"');
    expect(svg).toContain('aria-describedby="diagram-1-desc"');
    expect(svg).toContain('<desc id="diagram-1-desc">Old description</desc>');
    const styleIndex = svg.indexOf("<style");
    const titleIndex = svg.indexOf('<title id="diagram-1-title">');
    const descIndex = svg.indexOf('<desc id="diagram-1-desc">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(descIndex).toBeGreaterThan(titleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("preserves native accTitle and accDescr in current style-first order when title is omitted", async () => {
    const svg = await renderMermaidMotion(titledSource, {
      id: "diagram-1",
    });

    const rootContent = svg.slice(svg.indexOf(">") + 1);
    expect(rootContent.startsWith("<style")).toBe(true);
    expect(svg).toContain('<title id="diagram-1-title">Old title</title>');
    expect(svg).toContain('<desc id="diagram-1-desc">Old description</desc>');
    expect(svg).toContain('aria-labelledby="diagram-1-title"');
    expect(svg).toContain('aria-describedby="diagram-1-desc"');
    expect(svg).not.toContain("aria-label=");
    expect(svg.match(/<title\b/g)).toHaveLength(1);
    expect(svg.match(/<desc\b/g)).toHaveLength(1);
    const styleIndex = svg.indexOf("<style");
    const titleIndex = svg.indexOf('<title id="diagram-1-title">');
    const descIndex = svg.indexOf('<desc id="diagram-1-desc">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(descIndex).toBeGreaterThan(titleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("escapes markup characters in explicit title text", async () => {
    const svg = await renderMermaidMotion(flowchartSource, {
      id: "escaped",
      title: 'Orders & payments <v2> "quoted"',
    });

    expect(svg).toContain('aria-labelledby="escaped-title"');
    expect(svg).toContain(
      '<title id="escaped-title">Orders &amp; payments &lt;v2&gt; &quot;quoted&quot;</title>',
    );
    expect(svg).not.toContain("<v2>");
  });

  it("uses aria-label only for an idless root and preserves description", () => {
    const input =
      '<svg role="img" aria-roledescription="flowchart" aria-label="Old" aria-labelledby="old-title" aria-describedby="old-desc"><title id="old-title">Old</title><desc id="old-desc">Details</desc><g></g></svg>';
    const svg = animateMermaidSvg(input, { title: "Orders & payments" });
    const rootTag = svg.slice(0, svg.indexOf(">"));

    expect(rootTag).not.toContain(' id="');
    expect(rootTag).toContain('aria-label="Orders &amp; payments"');
    expect(rootTag).not.toContain("aria-labelledby=");
    expect(svg).not.toContain("<title");
    expect(svg).toContain('<desc id="old-desc">Details</desc>');
    expect(rootTag).toContain('aria-describedby="old-desc"');
    expect(rootTag).toContain('role="img"');
    expect(rootTag).toContain('aria-roledescription="flowchart"');
    const styleIndex = svg.indexOf("<style");
    const descIndex = svg.indexOf('<desc id="old-desc">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(descIndex).toBeGreaterThan(styleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("validates and trims explicit titles", async () => {
    for (const title of ["", "   ", 42 as never]) {
      expect(() => animateMermaidSvg("<svg></svg>", { title })).toThrow(
        RangeError,
      );
      expect(() => animateMermaidSvg("<svg></svg>", { title })).toThrow(
        "title must be a non-empty string.",
      );
    }

    const svg = await renderMermaidMotion(flowchartSource, {
      id: "trimmed",
      title: "  Trimmed title  ",
    });
    expect(svg).toContain('<title id="trimmed-title">Trimmed title</title>');
    expect(svg).toContain('aria-labelledby="trimmed-title"');
  });

  it("characterizes repeated direct renders and distinct explicit ids", async () => {
    const defaultId = defaultMermaidId(flowchartSource);
    const first = await renderMermaidMotion(flowchartSource, {
      title: "Shared",
    });
    const second = await renderMermaidMotion(flowchartSource, {
      title: "Shared",
    });
    expect(first).toContain(`id="${defaultId}"`);
    expect(second).toContain(`id="${defaultId}"`);
    expect(first).toContain(`aria-labelledby="${defaultId}-title"`);
    expect(second).toContain(`aria-labelledby="${defaultId}-title"`);

    const one = await renderMermaidMotion(flowchartSource, {
      id: "first",
      title: "Shared",
    });
    const two = await renderMermaidMotion(flowchartSource, {
      id: "second",
      title: "Shared",
    });
    expect(one).toContain('id="first"');
    expect(one).toContain('aria-labelledby="first-title"');
    expect(one).toContain('<title id="first-title">Shared</title>');
    expect(two).toContain('id="second"');
    expect(two).toContain('aria-labelledby="second-title"');
    expect(two).toContain('<title id="second-title">Shared</title>');
    expect(one).not.toEqual(two);
  });

  it("falls back to aria-label for whitespace-containing root ids", async () => {
    const input =
      '<svg id="order flow" role="img" aria-roledescription="flowchart" aria-label="Old label" aria-labelledby="old-ref" aria-describedby="existing-desc"><title id="old-ref">Old title</title><desc id="existing-desc">Existing description</desc><g></g></svg>';
    const svg = animateMermaidSvg(input, { title: "Order flow" });
    const rootTag = svg.slice(0, svg.indexOf(">"));

    expect(rootTag).toContain('id="order flow"');
    expect(rootTag).toContain('aria-label="Order flow"');
    expect(rootTag).not.toContain("aria-labelledby=");
    expect(svg).not.toContain("<title");
    expect(svg).toContain(
      '<desc id="existing-desc">Existing description</desc>',
    );
    expect(rootTag).toContain('aria-describedby="existing-desc"');
    const styleIndex = svg.indexOf("<style");
    const descIndex = svg.indexOf('<desc id="existing-desc">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(descIndex).toBeGreaterThan(styleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);

    const rendered = await renderMermaidMotion(flowchartSource, {
      id: "order flow",
      title: "Order flow",
    });
    expect(rendered).toContain('id="order flow"');
    expect(rendered).toContain('aria-label="Order flow"');
    expect(rendered).not.toContain("aria-labelledby=");
    expect(rendered).not.toContain("<title");

    for (const id of ["order\tflow", "", " order "]) {
      const boundaryInput = `<svg id="${id}" role="img" aria-labelledby="old-ref" aria-describedby="old-desc"><title id="old-ref">Old</title><desc id="old-desc">Details</desc><g></g></svg>`;
      const boundarySvg = animateMermaidSvg(boundaryInput, {
        title: "Order flow",
      });
      const boundaryRoot = boundarySvg.slice(0, boundarySvg.indexOf(">"));
      expect(boundaryRoot).toContain(`id="${id}"`);
      expect(boundaryRoot).toContain('aria-label="Order flow"');
      expect(boundaryRoot).not.toContain("aria-labelledby=");
      expect(boundarySvg).not.toContain("<title");
      expect(boundarySvg).toContain('<desc id="old-desc">Details</desc>');
      expect(boundaryRoot).toContain('aria-describedby="old-desc"');
    }
  });

  it("replaces competing names on an id-bearing root and preserves description", () => {
    const input =
      '<svg id="existing" role="img" aria-roledescription="flowchart" aria-label="Old label" aria-labelledby="old-ref" aria-describedby="existing-desc"><title id="old-ref">Old title</title><desc id="existing-desc">Existing description</desc><g></g></svg>';
    const svg = animateMermaidSvg(input, { title: "New title" });
    const rootTag = svg.slice(0, svg.indexOf(">"));

    expect(rootTag).toContain('id="existing"');
    expect(rootTag).not.toContain("aria-label=");
    expect(rootTag).toContain('aria-labelledby="existing-title"');
    expect(rootTag).toContain('aria-describedby="existing-desc"');
    expect(svg.match(/<title\b/g)).toHaveLength(1);
    expect(svg).toContain('<title id="existing-title">New title</title>');
    expect(svg).not.toContain("Old title");
    expect(svg).not.toContain('id="old-ref"');
    expect(svg).toContain(
      '<desc id="existing-desc">Existing description</desc>',
    );
    const styleIndex = svg.indexOf("<style");
    const titleIndex = svg.indexOf('<title id="existing-title">');
    const descIndex = svg.indexOf('<desc id="existing-desc">');
    const groupIndex = svg.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(descIndex).toBeGreaterThan(titleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("rejects titles containing XML 1.0-invalid characters", async () => {
    const invalidTitles = [
      "a\u0000b",
      "a\u000Bb",
      "a\u000Cb",
      "a\uD800b",
      "a\uFFFEb",
      "a\uFFFFb",
      "\u000BValid",
      "Valid\u000C",
    ];

    for (const title of invalidTitles) {
      expect(() => animateMermaidSvg("<svg></svg>", { title })).toThrow(
        RangeError,
      );
      expect(() => animateMermaidSvg("<svg></svg>", { title })).toThrow(
        "title contains characters that are not valid in XML 1.0.",
      );
      await expect(
        renderMermaidMotion(flowchartSource, { id: "invalid-title", title }),
      ).rejects.toThrow(
        "title contains characters that are not valid in XML 1.0.",
      );
    }

    expect(() =>
      animateMermaidSvg('<svg role="img"></svg>', { title: "a\u000Bb" }),
    ).toThrow("title contains characters that are not valid in XML 1.0.");

    const valid = await renderMermaidMotion(flowchartSource, {
      id: "valid-xml",
      title: "Line\tBreak 😀",
    });
    expect(valid).toContain('aria-labelledby="valid-xml-title"');
    expect(valid).toContain(
      '<title id="valid-xml-title">Line\tBreak &#128512;</title>',
    );
  });

  it("characterizes explicit ids that collide with a derived title id", async () => {
    const first = await renderMermaidMotion(flowchartSource, {
      id: "foo",
      title: "First",
    });
    const second = await renderMermaidMotion(flowchartSource, {
      id: "foo-title",
      title: "Second",
    });

    expect(first).toContain('id="foo"');
    expect(first).toContain('aria-labelledby="foo-title"');
    expect(first).toContain('<title id="foo-title">First</title>');
    expect(second).toContain('id="foo-title"');
    expect(second).toContain('aria-labelledby="foo-title-title"');
    expect(second).toContain('<title id="foo-title-title">Second</title>');
  });

  it("rejects invalid options and non-SVG input", () => {
    expect(() => animateMermaidSvg("<svg></svg>", { delay: -1 })).toThrow(
      RangeError,
    );
    expect(() =>
      animateMermaidSvg("<svg></svg>", {
        edgeEffect: "sparkle" as never,
      }),
    ).toThrow(RangeError);
    expect(() => animateMermaidSvg("<div></div>")).toThrow(
      "expected an <svg> root element",
    );
  });
});
