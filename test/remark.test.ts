import type { Root } from "mdast";
import { describe, expect, it } from "vitest";

import { defaultMermaidId, renderMermaidMotion } from "../src/render.js";
import remarkMermaidMotion from "../src/remark.js";

const diagram = "flowchart LR\n  A[Start] --> B[End]";

describe("renderMermaidMotion", () => {
  it("is deterministic for the same source", async () => {
    const first = await renderMermaidMotion(diagram);
    const second = await renderMermaidMotion(diagram);
    expect(first).toBe(second);
    expect(first).toContain(`id="${defaultMermaidId(diagram)}"`);
  });
});

describe("remarkMermaidMotion", () => {
  it("replaces mermaid fences with animated inline SVGs", async () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", value: "Before" },
            { type: "code", lang: "mermaid", meta: null, value: diagram },
            { type: "text", value: "After" },
          ],
        },
        { type: "code", lang: "js", meta: null, value: "const x = 1;" },
      ],
    } as unknown as Root;

    const transform = remarkMermaidMotion({
      idPrefix: "diagram",
      mode: "scroll",
    });
    const result = await transform(tree);

    const paragraph = result.children[0];
    expect(paragraph?.type).toBe("paragraph");
    const htmlNodes = (
      paragraph as { children: Array<{ type: string; value?: string }> }
    ).children.filter((child) => child.type === "html");
    expect(htmlNodes).toHaveLength(1);
    expect(htmlNodes[0]?.value).toContain('id="diagram-0"');
    expect(htmlNodes[0]?.value).toContain('data-mm-mode="scroll"');
    expect(result.children[1]).toEqual({
      type: "code",
      lang: "js",
      meta: null,
      value: "const x = 1;",
    });
  });

  it("uses unique ids for multiple diagrams", async () => {
    const tree = {
      type: "root",
      children: [
        { type: "code", lang: "mermaid", meta: null, value: diagram },
        { type: "code", lang: "mermaid", meta: null, value: diagram },
      ],
    } as unknown as Root;

    const transform = remarkMermaidMotion({ idPrefix: "d" });
    const result = await transform(tree);
    expect((result.children[0] as { value: string }).value).toContain(
      'id="d-0"',
    );
    expect((result.children[1] as { value: string }).value).toContain(
      'id="d-1"',
    );
  });

  it("reports the diagram id when Mermaid fails", async () => {
    const tree = {
      type: "root",
      children: [
        { type: "code", lang: "mermaid", meta: null, value: "not a diagram" },
      ],
    } as unknown as Root;

    const transform = remarkMermaidMotion({ idPrefix: "broken" });
    await expect(transform(tree)).rejects.toThrow(
      /mermaid-motion failed to render diagram broken-0/,
    );
  });
});
