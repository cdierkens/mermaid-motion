export type MotionMode = "load" | "scroll";
export type NodeEffect = "pop" | "fade" | "none";
export type EdgeEffect = "draw" | "fade" | "none";

export interface MermaidMotionOptions {
  /** Start the animation on page load, or link it to scroll progress via CSS `view()`. Default `"load"`. */
  readonly mode?: MotionMode;
  /** Initial delay before the first element animates, in milliseconds. Default `0`. */
  readonly delay?: number;
  /** Extra gap between sibling nodes and sequential messages, in milliseconds. Default `70`. */
  readonly stagger?: number;
  /** Duration of node animations, in milliseconds. Default `260`. */
  readonly nodeDuration?: number;
  /** Duration of edge animations, in milliseconds. Default `320`. */
  readonly edgeDuration?: number;
  /** Duration of edge label animations, in milliseconds. Default `220`. */
  readonly labelDuration?: number;
  /** How nodes appear. Default `"pop"`. */
  readonly nodeEffect?: NodeEffect;
  /** How edges appear. Default `"draw"`. */
  readonly edgeEffect?: EdgeEffect;
  /** Disable all motion under `prefers-reduced-motion: reduce`. Default `true`. */
  readonly respectReducedMotion?: boolean;
  /** Optional accessible name; trimmed and applied as a title or aria-label on the root SVG. */
  readonly title?: string;
}

export interface ResolvedMermaidMotionOptions {
  readonly mode: MotionMode;
  readonly delay: number;
  readonly stagger: number;
  readonly nodeDuration: number;
  readonly edgeDuration: number;
  readonly labelDuration: number;
  readonly nodeEffect: NodeEffect;
  readonly edgeEffect: EdgeEffect;
  readonly respectReducedMotion: boolean;
  readonly title: string | undefined;
}

const MODES: readonly MotionMode[] = ["load", "scroll"];
const NODE_EFFECTS: readonly NodeEffect[] = ["pop", "fade", "none"];
const EDGE_EFFECTS: readonly EdgeEffect[] = ["draw", "fade", "none"];

function nonNegative(
  value: number | undefined,
  fallback: number,
  name: string,
): number {
  const resolved = value ?? fallback;
  if (!Number.isFinite(resolved) || resolved < 0) {
    throw new RangeError(
      `${name} must be a finite number greater than or equal to 0.`,
    );
  }
  return resolved;
}

function oneOf<T extends string>(
  value: T | undefined,
  allowed: readonly T[],
  fallback: T,
  name: string,
): T {
  const resolved = value ?? fallback;
  if (!allowed.includes(resolved)) {
    throw new RangeError(`${name} must be one of ${allowed.join(", ")}.`);
  }
  return resolved;
}

function isXml10Text(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (
      codePoint === undefined ||
      (codePoint !== 0x9 &&
        codePoint !== 0xa &&
        codePoint !== 0xd &&
        (codePoint < 0x20 ||
          (codePoint >= 0xd800 && codePoint <= 0xdfff) ||
          codePoint === 0xfffe ||
          codePoint === 0xffff))
    ) {
      return false;
    }
  }
  return true;
}

function optionalTitle(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new RangeError("title must be a non-empty string.");
  }
  if (!isXml10Text(value)) {
    throw new RangeError(
      "title contains characters that are not valid in XML 1.0.",
    );
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError("title must be a non-empty string.");
  }
  return trimmed;
}

export function resolveOptions(
  options: MermaidMotionOptions = {},
): ResolvedMermaidMotionOptions {
  return {
    mode: oneOf(options.mode, MODES, "load", "mode"),
    delay: nonNegative(options.delay, 0, "delay"),
    stagger: nonNegative(options.stagger, 70, "stagger"),
    nodeDuration: nonNegative(options.nodeDuration, 260, "nodeDuration"),
    edgeDuration: nonNegative(options.edgeDuration, 320, "edgeDuration"),
    labelDuration: nonNegative(options.labelDuration, 220, "labelDuration"),
    nodeEffect: oneOf(options.nodeEffect, NODE_EFFECTS, "pop", "nodeEffect"),
    edgeEffect: oneOf(options.edgeEffect, EDGE_EFFECTS, "draw", "edgeEffect"),
    respectReducedMotion: options.respectReducedMotion ?? true,
    title: optionalTitle(options.title),
  };
}
