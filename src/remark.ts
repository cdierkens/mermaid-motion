import type { Code, Html, Parent, Root } from "mdast";

import {
  renderMermaidMotion,
  type RenderMermaidMotionOptions,
} from "./render.js";

export interface RemarkMermaidMotionOptions extends RenderMermaidMotionOptions {
  /** Prefix for generated diagram ids. Default `"mm"`. */
  readonly idPrefix?: string;
}

/**
 * Remark plugin that replaces ```mermaid code fences with animated inline SVGs
 * rendered at build time. No client JavaScript is emitted.
 */
export default function remarkMermaidMotion(
  options: RemarkMermaidMotionOptions = {},
) {
  const { idPrefix = "mm", ...renderOptions } = options;

  return async function transform(tree: Root): Promise<Root> {
    let diagramIndex = 0;

    async function visit(parent: Parent): Promise<void> {
      for (let index = 0; index < parent.children.length; index += 1) {
        const node = parent.children[index];
        if (!node) continue;
        if (node.type === "code" && (node as Code).lang === "mermaid") {
          const code = node as Code;
          const id = `${idPrefix}-${diagramIndex}`;
          diagramIndex += 1;
          let svg: string;
          try {
            svg = await renderMermaidMotion(code.value, {
              ...renderOptions,
              id,
            });
          } catch (error) {
            throw new Error(
              `mermaid-motion failed to render diagram ${id}: ${
                error instanceof Error ? error.message : String(error)
              }`,
              { cause: error },
            );
          }
          const html: Html = { type: "html", value: svg };
          parent.children[index] = html;
        } else if ("children" in node && Array.isArray(node.children)) {
          await visit(node as Parent);
        }
      }
    }

    await visit(tree);
    return tree;
  };
}
