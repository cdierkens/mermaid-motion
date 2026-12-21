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

    const transform = remarkMermaidMotion({
      idPrefix: "d",
      title: "Shared title",
    });
    const result = await transform(tree);
    const first = (result.children[0] as { value: string }).value;
    const second = (result.children[1] as { value: string }).value;
    expect(first).toContain('id="d-0"');
    expect(first).toContain('<title id="d-0-title">Shared title</title>');
    expect(first).toContain('aria-labelledby="d-0-title"');
    expect(second).toContain('id="d-1"');
    expect(second).toContain('<title id="d-1-title">Shared title</title>');
    expect(second).toContain('aria-labelledby="d-1-title"');
  });

  it("applies the title option and overrides native accTitle while preserving accDescr", async () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "code",
          lang: "mermaid",
          meta: null,
          value: `flowchart LR
 accTitle: Old title
 accDescr: Old description
 A --> B`,
        },
      ],
    } as unknown as Root;

    const result = await remarkMermaidMotion({
      idPrefix: "diagram",
      title: "Plugin title",
    })(tree);
    const html = (result.children[0] as { value: string }).value;
    expect(html).toContain('id="diagram-0"');
    expect(html).toContain('<title id="diagram-0-title">Plugin title</title>');
    expect(html).toContain('aria-labelledby="diagram-0-title"');
    expect(html).toContain('aria-describedby="diagram-0-desc"');
    expect(html).toContain('<desc id="diagram-0-desc">Old description</desc>');
    expect(html).not.toContain("Old title");
    const styleIndex = html.indexOf("<style");
    const titleIndex = html.indexOf('<title id="diagram-0-title">');
    const descIndex = html.indexOf('<desc id="diagram-0-desc">');
    const groupIndex = html.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(descIndex).toBeGreaterThan(titleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("preserves native accTitle and accDescr without a title option", async () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "code",
          lang: "mermaid",
          meta: null,
          value: `flowchart LR
 accTitle: Native title
 accDescr: Native description
 A --> B`,
        },
      ],
    } as unknown as Root;

    const result = await remarkMermaidMotion({ idPrefix: "native" })(tree);
    const html = (result.children[0] as { value: string }).value;
    expect(html).toContain('<title id="native-0-title">Native title</title>');
    expect(html).toContain(
      '<desc id="native-0-desc">Native description</desc>',
    );
    expect(html).toContain('aria-labelledby="native-0-title"');
    expect(html).toContain('aria-describedby="native-0-desc"');
    expect(html.slice(html.indexOf(">") + 1).startsWith("<style")).toBe(true);
    const styleIndex = html.indexOf("<style");
    const titleIndex = html.indexOf('<title id="native-0-title">');
    const descIndex = html.indexOf('<desc id="native-0-desc">');
    const groupIndex = html.indexOf("<g");
    expect(styleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeGreaterThan(styleIndex);
    expect(descIndex).toBeGreaterThan(titleIndex);
    expect(groupIndex).toBeGreaterThan(descIndex);
  });

  it("falls back to aria-label for whitespace-containing idPrefix", async () => {
    const makeTree = () =>
      ({
        type: "root",
        children: [
          { type: "code", lang: "mermaid", meta: null, value: diagram },
        ],
      }) as unknown as Root;

    const result = await remarkMermaidMotion({
      idPrefix: "my prefix",
      title: "Diagram name",
    })(makeTree());
    const html = (result.children[0] as { value: string }).value;
    const rootTag = html.slice(0, html.indexOf(">"));
    expect(rootTag).toContain('id="my prefix-0"');
    expect(rootTag).toContain('aria-label="Diagram name"');
    expect(rootTag).not.toContain("aria-labelledby=");
    expect(html).not.toContain("<title");
    expect(html).toContain("<style");
    expect(html).toContain("<g");

    const leading = await remarkMermaidMotion({
      idPrefix: " my-prefix ",
      title: "Diagram name",
    })(makeTree());
    const leadingHtml = (leading.children[0] as { value: string }).value;
    const leadingRoot = leadingHtml.slice(0, leadingHtml.indexOf(">"));
    expect(leadingRoot).toContain('id=" my-prefix -0"');
    expect(leadingRoot).toContain('aria-label="Diagram name"');
    expect(leadingRoot).not.toContain("aria-labelledby=");
    expect(leadingHtml).not.toContain("<title");
  });

  it("reports invalid titles with the contextual diagram id", async () => {
    const tree = {
      type: "root",
      children: [{ type: "code", lang: "mermaid", meta: null, value: diagram }],
    } as unknown as Root;

    await expect(
      remarkMermaidMotion({ idPrefix: "bad", title: "   " })(tree),
    ).rejects.toThrow(
      "mermaid-motion failed to render diagram bad-0: title must be a non-empty string.",
    );
  });

  it("reports XML 1.0-invalid titles with the contextual diagram id", async () => {
    const tree = {
      type: "root",
      children: [{ type: "code", lang: "mermaid", meta: null, value: diagram }],
    } as unknown as Root;

    await expect(
      remarkMermaidMotion({ idPrefix: "bad-xml", title: "Bad\u0000title" })(
        tree,
      ),
    ).rejects.toThrow(
      "mermaid-motion failed to render diagram bad-xml-0: title contains characters that are not valid in XML 1.0.",
    );

    await expect(
      remarkMermaidMotion({
        idPrefix: "leading-bad",
        title: "\u000BLeadingTitle",
      })(tree),
    ).rejects.toThrow(
      "mermaid-motion failed to render diagram leading-bad-0: title contains characters that are not valid in XML 1.0.",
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
