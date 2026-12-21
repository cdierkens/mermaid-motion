import { renderMermaidMotion } from "./render.js";
// src/remark.ts
/**
* Remark plugin that replaces ```mermaid code fences with animated inline SVGs
* rendered at build time. No client JavaScript is emitted.
*/
function remarkMermaidMotion(options = {}) {
	const { idPrefix = "mm", ...renderOptions } = options;
	return async function transform(tree) {
		let diagramIndex = 0;
		async function visit(parent) {
			for (let index = 0; index < parent.children.length; index += 1) {
				const node = parent.children[index];
				if (!node) continue;
				if (node.type === "code" && node.lang === "mermaid") {
					const code = node;
					const id = `${idPrefix}-${diagramIndex}`;
					diagramIndex += 1;
					let svg;
					try {
						svg = await renderMermaidMotion(code.value, {
							...renderOptions,
							id
						});
					} catch (error) {
						throw new Error(`mermaid-motion failed to render diagram ${id}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
					}
					const html = {
						type: "html",
						value: svg
					};
					parent.children[index] = html;
				} else if ("children" in node && Array.isArray(node.children)) await visit(node);
			}
		}
		await visit(tree);
		return tree;
	};
}
export { remarkMermaidMotion as default };
