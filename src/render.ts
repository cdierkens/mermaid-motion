import { createHash } from "node:crypto";
import { createMermaid, type InitializeConfig } from "mermaid";

import { animateMermaidSvg } from "./animate.js";
import type { MermaidMotionOptions } from "./options.js";

export interface RenderMermaidMotionOptions extends MermaidMotionOptions {
  /** SVG and Mermaid render id. Defaults to a deterministic hash of the source. */
  readonly id?: string;
  /** Configuration passed to that render's Mermaid instance. */
  readonly mermaidConfig?: InitializeConfig;
}

export function defaultMermaidId(source: string): string {
  return `mm-${createHash("sha256").update(source).digest("hex").slice(0, 12)}`;
}

/**
 * Renders Mermaid source to an animated inline SVG at build time.
 */
export async function renderMermaidMotion(
  source: string,
  options: RenderMermaidMotionOptions = {},
): Promise<string> {
  const { id, mermaidConfig, ...motionOptions } = options;
  const mermaid = createMermaid();
  mermaid.initialize({
    startOnLoad: false,
    deterministic: true,
    ...mermaidConfig,
  });
  const { svg } = await mermaid.render(id ?? defaultMermaidId(source), source);
  return animateMermaidSvg(svg, motionOptions);
}
