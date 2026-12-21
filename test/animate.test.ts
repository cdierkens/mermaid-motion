import { describe, expect, it } from "vitest";

import { animateMermaidSvg } from "../src/index.js";
import { renderMermaidMotion } from "../src/render.js";

const flowchartSource = `flowchart LR
  A[Receive ticket] --> B{Severity?}
  B -->|P1| C[Page on-call]
  B -->|P2| D[Create incident]
  C --> E[Mitigate]
  D --> E`;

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
