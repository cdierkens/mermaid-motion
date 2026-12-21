import { InitializeConfig } from "mermaid";
import { MermaidMotionOptions } from "./options-eace6b91.js";
export interface RenderMermaidMotionOptions extends MermaidMotionOptions {
  /** SVG and Mermaid render id. Defaults to a deterministic hash of the source. */
  readonly id?: string;
  /** Configuration passed to that render's Mermaid instance. */
  readonly mermaidConfig?: InitializeConfig;
}
export declare function defaultMermaidId(source: string): string;
/**
 * Renders Mermaid source to an animated inline SVG at build time.
 */
export declare function renderMermaidMotion(source: string, options?: RenderMermaidMotionOptions): Promise<string>;