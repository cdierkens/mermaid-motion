import { parseDocument } from "htmlparser2";
import { Element, Text, isTag } from "domhandler";
import serialize from "dom-serializer";
// src/options.ts
const MODES = ["load", "scroll"];
const NODE_EFFECTS = [
	"pop",
	"fade",
	"none"
];
const EDGE_EFFECTS = [
	"draw",
	"fade",
	"none"
];
function nonNegative(value, fallback, name) {
	const resolved = value ?? fallback;
	if (!Number.isFinite(resolved) || resolved < 0) throw new RangeError(`${name} must be a finite number greater than or equal to 0.`);
	return resolved;
}
function oneOf(value, allowed, fallback, name) {
	const resolved = value ?? fallback;
	if (!allowed.includes(resolved)) throw new RangeError(`${name} must be one of ${allowed.join(", ")}.`);
	return resolved;
}
function isXml10Text(value) {
	for (const character of value) {
		const codePoint = character.codePointAt(0);
		if (codePoint === void 0 || codePoint !== 9 && codePoint !== 10 && codePoint !== 13 && (codePoint < 32 || codePoint >= 55296 && codePoint <= 57343 || codePoint === 65534 || codePoint === 65535)) return false;
	}
	return true;
}
function optionalTitle(value) {
	if (value === void 0) return void 0;
	if (typeof value !== "string") throw new RangeError("title must be a non-empty string.");
	if (!isXml10Text(value)) throw new RangeError("title contains characters that are not valid in XML 1.0.");
	const trimmed = value.trim();
	if (trimmed.length === 0) throw new RangeError("title must be a non-empty string.");
	return trimmed;
}
function resolveOptions(options = {}) {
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
		title: optionalTitle(options.title)
	};
}
// src/animate.ts
function classTokens(el) {
	return (el.attribs["class"] ?? "").split(/\s+/).filter(Boolean);
}
function hasClass(el, name) {
	return classTokens(el).includes(name);
}
function dataAst(el) {
	return el.attribs["data-ast"];
}
function addClass(el, name) {
	if (hasClass(el, name)) return;
	const existing = el.attribs["class"]?.trim();
	el.attribs["class"] = existing ? `${existing} ${name}` : name;
}
function appendStyle(el, declarations) {
	const existing = el.attribs["style"]?.trim();
	if (!existing) {
		el.attribs["style"] = declarations;
		return;
	}
	el.attribs["style"] = `${existing.replace(/;+$/, "")};${declarations}`;
}
function walk(el, visit) {
	visit(el);
	for (const child of el.children) if (isTag(child)) walk(child, visit);
}
function wrapChildren(el, className) {
	const wrapper = new Element("g", { class: className }, [...el.children]);
	el.children = [wrapper];
	return wrapper;
}
function ms(value) {
	return `${Math.round(value)}ms`;
}
function parseEdgeAst(value) {
	if (!value?.startsWith("e:")) return void 0;
	const body = value.slice(2);
	const separator = body.indexOf(">");
	if (separator <= 0 || separator === body.length - 1) return void 0;
	return {
		from: body.slice(0, separator),
		to: body.slice(separator + 1)
	};
}
function scheduleGraph(nodes, edges, options) {
	const nodeByKey = /* @__PURE__ */ new Map();
	for (const node of nodes) if (!nodeByKey.has(node.key)) nodeByKey.set(node.key, node);
	const outgoing = /* @__PURE__ */ new Map();
	const incoming = /* @__PURE__ */ new Map();
	const validEdges = [];
	for (const edge of edges) {
		if (!nodeByKey.has(edge.from) || !nodeByKey.has(edge.to)) continue;
		validEdges.push(edge);
		const out = outgoing.get(edge.from) ?? [];
		out.push(edge);
		outgoing.set(edge.from, out);
		const inc = incoming.get(edge.to) ?? [];
		inc.push(edge);
		incoming.set(edge.to, inc);
	}
	const outgoingIndex = /* @__PURE__ */ new Map();
	for (const list of outgoing.values()) list.forEach((edge, index) => outgoingIndex.set(edge, index));
	const indegree = /* @__PURE__ */ new Map();
	for (const key of nodeByKey.keys()) indegree.set(key, 0);
	for (const edge of validEdges) indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
	const queue = [...nodeByKey.values()].filter((node) => (indegree.get(node.key) ?? 0) === 0).sort((a, b) => a.order - b.order);
	const topo = [];
	while (queue.length > 0) {
		queue.sort((a, b) => a.order - b.order);
		const current = queue.shift();
		if (!current) break;
		topo.push(current);
		for (const edge of outgoing.get(current.key) ?? []) {
			const next = (indegree.get(edge.to) ?? 0) - 1;
			indegree.set(edge.to, next);
			if (next === 0) {
				const node = nodeByKey.get(edge.to);
				if (node) queue.push(node);
			}
		}
	}
	const nodeDelays = /* @__PURE__ */ new Map();
	const edgeDelays = /* @__PURE__ */ new Map();
	if (topo.length !== nodeByKey.size) {
		[...nodeByKey.values()].sort((a, b) => a.order - b.order).forEach((node, index) => {
			nodeDelays.set(node.key, options.delay + index * (options.nodeDuration * .45 + options.stagger));
		});
		edges.forEach((edge, index) => {
			const sourceDelay = nodeDelays.get(edge.from);
			edgeDelays.set(edge, sourceDelay === void 0 ? options.delay + index * options.stagger : sourceDelay + options.nodeDuration * .35);
		});
		return {
			edgeDelays,
			nodeDelays
		};
	}
	const depth = /* @__PURE__ */ new Map();
	for (const node of topo) {
		const parents = incoming.get(node.key) ?? [];
		depth.set(node.key, parents.length === 0 ? 0 : Math.max(...parents.map((edge) => (depth.get(edge.from) ?? 0) + 1)));
	}
	const maxDepth = Math.max(0, ...depth.values());
	for (let level = 0; level <= maxDepth; level += 1) {
		const levelNodes = topo.filter((node) => depth.get(node.key) === level).sort((a, b) => a.order - b.order);
		let previousStart = Number.NEGATIVE_INFINITY;
		for (const node of levelNodes) {
			let start;
			if (level === 0) start = Math.max(options.delay, previousStart + options.stagger);
			else {
				const candidates = (incoming.get(node.key) ?? []).map((edge) => {
					return (nodeDelays.get(edge.from) ?? options.delay) + options.nodeDuration * .35 + (outgoingIndex.get(edge) ?? 0) * options.stagger * .5 + options.edgeDuration * .85;
				});
				start = Math.max(Number.NEGATIVE_INFINITY, ...candidates, previousStart === Number.NEGATIVE_INFINITY ? Number.NEGATIVE_INFINITY : previousStart + options.stagger);
			}
			nodeDelays.set(node.key, start);
			previousStart = start;
		}
	}
	for (const edge of edges) {
		const sourceStart = nodeDelays.get(edge.from);
		if (sourceStart === void 0) {
			edgeDelays.set(edge, options.delay + edge.order * options.stagger);
			continue;
		}
		edgeDelays.set(edge, sourceStart + options.nodeDuration * .35 + (outgoingIndex.get(edge) ?? 0) * options.stagger * .5);
	}
	return {
		edgeDelays,
		nodeDelays
	};
}
function styleDeclarations(entries) {
	return entries.map(([name, value]) => `${name}:${value}`).join(";");
}
function applyNode(el, delay, options) {
	el.attribs["data-mm"] = "node";
	el.attribs["data-mm-effect"] = options.nodeEffect;
	const first = el.children[0];
	if (!(el.children.length === 1 && first !== void 0 && isTag(first) && first.name === "g" && first.attribs["class"] === "mm-body")) wrapChildren(el, "mm-body");
	appendStyle(el, styleDeclarations([["--mm-delay", ms(delay)]]));
}
function findPrimaryEdgePath(el) {
	for (const child of el.children) {
		if (!isTag(child)) continue;
		if (child.name === "path" && !hasClass(child, "marker")) return child;
	}
}
function markMarkers(el) {
	for (const child of el.children) {
		if (!isTag(child)) continue;
		if (hasClass(child, "marker")) addClass(child, "mm-marker");
	}
}
function applyEdge(el, delay, options) {
	if (options.edgeEffect === "fade") {
		el.attribs["data-mm"] = "edge-fade";
		appendStyle(el, styleDeclarations([["--mm-delay", ms(delay)]]));
		return;
	}
	if (options.edgeEffect !== "draw") return;
	el.attribs["data-mm"] = "edge";
	const markerDelay = delay + options.edgeDuration * .65;
	appendStyle(el, styleDeclarations([["--mm-delay", ms(delay)], ["--mm-marker-delay", ms(markerDelay)]]));
	const primary = findPrimaryEdgePath(el);
	if (primary) {
		if (primary.attribs["stroke-dasharray"] !== void 0 || hasClass(primary, "edge-pattern-dotted") || hasClass(primary, "edge-pattern-dashed")) addClass(primary, "mm-line-fade");
		else {
			addClass(primary, "mm-draw");
			primary.attribs["pathLength"] = "1";
		}
	}
	markMarkers(el);
}
function applyLabel(el, delay) {
	el.attribs["data-mm"] = "label";
	appendStyle(el, styleDeclarations([["--mm-delay", ms(delay)]]));
}
function animateSequence(root, elements, options) {
	const participants = elements.filter((el) => el.name === "g" && hasClass(el, "participant"));
	const messages = elements.filter((el) => el.name === "g" && hasClass(el, "message") && dataAst(el)?.startsWith("m:"));
	participants.forEach((participant, index) => {
		if (options.nodeEffect === "none") return;
		participant.attribs["data-mm"] = "participant";
		appendStyle(participant, styleDeclarations([["--mm-delay", ms(options.delay + index * options.stagger)]]));
	});
	if (options.edgeEffect === "none") return;
	let cursor = options.delay + participants.length * options.stagger + options.nodeDuration * .5;
	messages.forEach((message) => {
		if (options.edgeEffect === "fade") {
			message.attribs["data-mm"] = "edge-fade";
			appendStyle(message, styleDeclarations([["--mm-delay", ms(cursor)]]));
		} else {
			message.attribs["data-mm"] = "message";
			appendStyle(message, styleDeclarations([
				["--mm-delay", ms(cursor)],
				["--mm-label-delay", ms(cursor + options.edgeDuration * .25)],
				["--mm-marker-delay", ms(cursor + options.edgeDuration * .65)]
			]));
			for (const child of message.children) {
				if (!isTag(child)) continue;
				if (hasClass(child, "messageText")) addClass(child, "mm-message-text");
				else if (hasClass(child, "arrowhead") || child.name === "polygon") addClass(child, "mm-message-arrow");
				else if (child.name === "line" || child.name === "path") {
					if (child.attribs["stroke-dasharray"] !== void 0 || hasClass(child, "messageLine1")) addClass(child, "mm-message-line-fade");
					else {
						addClass(child, "mm-message-line-draw");
						child.attribs["pathLength"] = "1";
					}
				}
			}
		}
		cursor += options.edgeDuration * .75 + options.stagger;
	});
}
function animateGraph(elements, options) {
	const nodes = [];
	const edges = [];
	const labelGroups = [];
	let order = 0;
	for (const el of elements) {
		if (el.name !== "g") continue;
		const ast = dataAst(el);
		if (ast?.startsWith("n:") && !nodes.some((node) => node.key === ast.slice(2))) nodes.push({
			el,
			key: ast.slice(2),
			order: order++
		});
		else if (ast?.startsWith("e:")) {
			const parsed = parseEdgeAst(ast);
			if (parsed) edges.push({
				el,
				...parsed,
				order: order++
			});
		} else if (hasClass(el, "edgeLabel")) labelGroups.push(el);
	}
	if (nodes.length === 0 && edges.length === 0) return;
	const schedule = scheduleGraph(nodes, edges, options);
	for (const node of nodes) {
		if (options.nodeEffect === "none") continue;
		const delay = schedule.nodeDelays.get(node.key) ?? options.delay;
		applyNode(node.el, delay, options);
	}
	for (const edge of edges) {
		const delay = schedule.edgeDelays.get(edge) ?? options.delay;
		applyEdge(edge.el, delay, options);
	}
	const edgeById = /* @__PURE__ */ new Map();
	for (const edge of edges) {
		const id = edge.el.attribs["data-id"];
		if (id) edgeById.set(id, edge);
	}
	labelGroups.forEach((label, index) => {
		if (options.edgeEffect === "none") return;
		const id = label.attribs["data-id"];
		const edge = id ? edgeById.get(id) : void 0;
		applyLabel(label, edge && schedule.edgeDelays.has(edge) ? (schedule.edgeDelays.get(edge) ?? options.delay) + options.edgeDuration * .55 : options.delay + index * options.stagger);
	});
}
function animateRemaining(elements, options) {
	let index = 0;
	for (const el of elements) {
		if (el.attribs["data-mm"] || el.attribs["data-mermaid-motion"]) continue;
		const ast = dataAst(el);
		if (!ast || !ast.includes(":")) continue;
		if (ast.startsWith("n:") || ast.startsWith("e:") || ast.startsWith("m:") || ast.startsWith("p:")) continue;
		el.attribs["data-mm"] = "generic";
		appendStyle(el, styleDeclarations([["--mm-delay", ms(options.delay + index * options.stagger)]]));
		index += 1;
	}
}
function motionCss(options) {
	const keyframes = `
@keyframes mm-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes mm-fade{from{opacity:0}to{opacity:1}}
@keyframes mm-pop{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:scale(1)}}
@keyframes mm-rise{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}`.trim();
	const rules = `
[data-mm="node"]>.mm-body{animation-duration:var(--mm-node-duration);animation-timing-function:cubic-bezier(.2,.8,.2,1);animation-delay:var(--mm-delay);animation-fill-mode:both}
[data-mm="node"][data-mm-effect="pop"]>.mm-body{animation-name:mm-pop;transform-box:fill-box;transform-origin:center}
[data-mm="node"][data-mm-effect="fade"]>.mm-body{animation-name:mm-fade}
[data-mm="edge-fade"]{animation:mm-fade var(--mm-edge-duration) ease-out var(--mm-delay) both}
[data-mm="edge"] .mm-draw{stroke-dasharray:1;animation:mm-draw var(--mm-edge-duration) ease-out var(--mm-delay) both}
[data-mm="edge"] .mm-line-fade{animation:mm-fade var(--mm-edge-duration) ease-out var(--mm-delay) both}
[data-mm="edge"] .mm-marker{animation:mm-fade var(--mm-marker-duration) ease-out var(--mm-marker-delay) both}
[data-mm="label"]{animation:mm-rise var(--mm-label-duration) ease-out var(--mm-delay) both}
[data-mm="participant"]{animation:mm-fade var(--mm-node-duration) ease-out var(--mm-delay) both}
[data-mm="message"] .mm-message-line-draw{stroke-dasharray:1;animation:mm-draw var(--mm-edge-duration) ease-out var(--mm-delay) both}
[data-mm="message"] .mm-message-line-fade{animation:mm-fade var(--mm-edge-duration) ease-out var(--mm-delay) both}
[data-mm="message"] .mm-message-arrow{animation:mm-fade var(--mm-marker-duration) ease-out var(--mm-marker-delay) both}
[data-mm="message"] .mm-message-text{animation:mm-rise var(--mm-label-duration) ease-out var(--mm-label-delay) both}
[data-mm="generic"]{animation:mm-fade var(--mm-node-duration) ease-out var(--mm-delay) both}`.trim();
	const guardedRules = options.respectReducedMotion ? `@media (prefers-reduced-motion: no-preference){${rules}}` : rules;
	if (options.mode !== "scroll") return `${keyframes}${guardedRules}`;
	const scrollRule = `${[
		`[data-mm="node"]>.mm-body`,
		`[data-mm="edge-fade"]`,
		`[data-mm="edge"] .mm-draw`,
		`[data-mm="edge"] .mm-line-fade`,
		`[data-mm="edge"] .mm-marker`,
		`[data-mm="label"]`,
		`[data-mm="participant"]`,
		`[data-mm="message"] .mm-message-line-draw`,
		`[data-mm="message"] .mm-message-line-fade`,
		`[data-mm="message"] .mm-message-arrow`,
		`[data-mm="message"] .mm-message-text`,
		`[data-mm="generic"]`
	].join(",")}{animation-delay:0s;animation-duration:1ms;animation-timeline:view();animation-range:entry 0% entry 100%}`;
	return `${keyframes}${guardedRules}@supports (animation-timeline: view()){${options.respectReducedMotion ? `@media (prefers-reduced-motion: no-preference){${scrollRule}}` : scrollRule}}`;
}
function removeRootTitleElements(root) {
	root.children = root.children.filter((child) => !(isTag(child) && child.name === "title"));
}
function applyAccessibleTitle(root, title) {
	if (title === void 0) return;
	removeRootTitleElements(root);
	delete root.attribs["aria-labelledby"];
	const rawRootId = root.attribs["id"];
	const rootId = rawRootId !== void 0 && rawRootId.length > 0 && !/[\t\n\f\r ]/.test(rawRootId) ? rawRootId : void 0;
	if (rootId !== void 0) {
		delete root.attribs["aria-label"];
		root.attribs["aria-labelledby"] = `${rootId}-title`;
		const titleElement = new Element("title", { id: `${rootId}-title` }, [new Text(title)]);
		root.children.splice(1, 0, titleElement);
		return;
	}
	root.attribs["aria-label"] = title;
}
function rootStyle(root, options) {
	root.attribs["data-mermaid-motion"] = "true";
	root.attribs["data-mm-mode"] = options.mode;
	appendStyle(root, styleDeclarations([
		["--mm-node-duration", ms(options.nodeDuration)],
		["--mm-edge-duration", ms(options.edgeDuration)],
		["--mm-label-duration", ms(options.labelDuration)],
		["--mm-marker-duration", ms(Math.min(180, options.edgeDuration))]
	]));
}
/**
* Adds CSS-only motion to a Mermaid-rendered SVG string.
*
* The returned SVG is self-contained: keyframes, timing variables, and
* reduced-motion handling live inside it. No client JavaScript is required.
*/
function animateMermaidSvg(svg, options = {}) {
	const resolved = resolveOptions(options);
	const doc = parseDocument(svg, { xmlMode: true });
	const root = doc.children.find((child) => isTag(child) && child.name === "svg");
	if (!root) throw new Error("mermaid-motion expected an <svg> root element.");
	if (root.attribs["data-mermaid-motion"] === "true") return svg;
	const elements = [];
	walk(root, (el) => elements.push(el));
	if (elements.some((el) => el.name === "g" && dataAst(el)?.startsWith("m:"))) animateSequence(root, elements, resolved);
	else animateGraph(elements, resolved);
	animateRemaining(elements, resolved);
	rootStyle(root, resolved);
	const style = new Element("style", {}, [new Text(motionCss(resolved))]);
	root.children.unshift(style);
	applyAccessibleTitle(root, resolved.title);
	return serialize(doc, { xmlMode: true });
}
export { animateMermaidSvg, resolveOptions };
