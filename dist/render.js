import { createHash } from "node:crypto";
import { createMermaid } from "mermaid";
import { animateMermaidSvg } from "./animate-4a65f09b.js";
// src/render.ts
function defaultMermaidId(source) {
	return `mm-${createHash("sha256").update(source).digest("hex").slice(0, 12)}`;
}
/**
* Renders Mermaid source to an animated inline SVG at build time.
*/
async function renderMermaidMotion(source, options = {}) {
	const { id, mermaidConfig, ...motionOptions } = options;
	const mermaid = createMermaid();
	mermaid.initialize({
		startOnLoad: false,
		deterministic: true,
		...mermaidConfig
	});
	const { svg } = await mermaid.render(id ?? defaultMermaidId(source), source);
	return animateMermaidSvg(svg, motionOptions);
}
export { defaultMermaidId, renderMermaidMotion };
