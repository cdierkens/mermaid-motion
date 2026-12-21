import { EdgeEffect, MermaidMotionOptions, MotionMode, NodeEffect, ResolvedMermaidMotionOptions, resolveOptions } from "./options-eace6b91.js";
/**
 * Adds CSS-only motion to a Mermaid-rendered SVG string.
 *
 * The returned SVG is self-contained: keyframes, timing variables, and
 * reduced-motion handling live inside it. No client JavaScript is required.
 */
export declare function animateMermaidSvg(svg: string, options?: MermaidMotionOptions): string;
export { type EdgeEffect, type MermaidMotionOptions, type MotionMode, type NodeEffect, type ResolvedMermaidMotionOptions, resolveOptions };