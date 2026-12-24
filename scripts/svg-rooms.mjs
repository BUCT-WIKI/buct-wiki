import clip from 'polygon-clipping';
import assert from 'node:assert/strict';
export function walls(plan) {
	const edges = [];
	for (const { d, f } of plan.geom) {
		if (f) continue;
		if (!/^M[-.\d]+ [-.\d]+(L[-.\d]+ [-.\d]+)+$/.test(d)) throw Error(d);
		const pts = d
			.slice(1)
			.split('L')
			.map((p) => p.split(' ').map(Number));
		for (let i = 1; i < pts.length; i++)
			if (String(pts[i]) !== String(pts[i - 1])) edges.push([pts[i - 1], pts[i]]);
	}
	return edges;
}
const cross = ([x, y], [a, b]) => x * b - y * a;
const sub = ([x, y], [a, b]) => [x - a, y - b];
const dot = ([x, y], [a, b]) => x * a + y * b;
export const area = (poly) => poly.reduce((a, p, i) => a + cross(p, poly[(i + 1) % poly.length]), 0) / 2;
export function inside([x, y], poly) {
	return poly.reduce((v, [a, b], i) => {
		const [c, d] = poly[(i + 1) % poly.length];
		return v !== (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a);
	}, false);
}
// Node all line intersections, including collinear overlapping wall segments. Each directed edge belongs to one face.
function faces(edges) {
	const graph = new Map();
	const point = (p) => {
		const xy = p.map((n) => Number(n.toFixed(6))),
			k = String(xy);
		if (!graph.has(k)) graph.set(k, { xy, adj: [], visited: new Set() });
		return graph.get(k);
	};
	for (const [a, b] of edges) {
		const v = sub(b, a),
			pts = new Set([point(a), point(b)]);
		for (const [c, d] of edges) {
			const w = sub(d, c),
				z = sub(c, a),
				det = cross(v, w);
			if (Math.abs(det) < 1e-8) {
				if (Math.abs(cross(z, v)) < 1e-8)
					for (const p of [c, d]) if (dot(sub(p, a), sub(p, b)) <= 0) pts.add(point(p));
			} else {
				const t = cross(z, w) / det,
					u = cross(z, v) / det;
				if (Math.min(t, u) >= -1e-9 && Math.max(t, u) <= 1 + 1e-9)
					pts.add(point([a[0] + t * v[0], a[1] + t * v[1]]));
			}
		}
		const list = [...pts].sort((p, q) => dot(sub(p.xy, q.xy), v));
		for (let i = 1; i < list.length; i++) {
			const x = list[i - 1],
				y = list[i];
			if (!x.adj.includes(y)) {
				x.adj.push(y);
				y.adj.push(x);
			}
		}
	}
	// Walking to the previous angular neighbour keeps the same face on the right in SVG coordinates.
	for (const n of graph.values()) {
		const angle = (p) => Math.atan2(p.xy[1] - n.xy[1], p.xy[0] - n.xy[0]);
		n.adj.sort((p, q) => angle(p) - angle(q));
	}
	const result = [];
	for (const n of graph.values())
		for (const next of n.adj) {
			let a = n,
				b = next;
			const ring = [];
			while (!a.visited.has(b)) {
				a.visited.add(b);
				ring.push(a.xy);
				const adj = b.adj;
				[a, b] = [b, adj[(adj.indexOf(a) + adj.length - 1) % adj.length]];
			}
			if (area(ring) > 1) result.push(ring);
		}
	return result.sort((p, q) => area(p) - area(q));
}
// Drop collinear points and out-and-back spikes from dangling wall ends.
function clean(poly) {
	const p = poly.slice();
	let i;
	while (
		p.length > 3 &&
		(i = p.findIndex((v, i) => {
			const a = p[(i + p.length - 1) % p.length],
				b = p[(i + 1) % p.length];
			return a === b || a === v || v === b || Math.abs(cross(sub(a, v), sub(b, v))) < 1e-10;
		})) >= 0
	)
		p.splice(i, 1);
	return p;
}
function extend(a, b, d) {
	const len = Math.hypot(...sub(a, b));
	return a.map((v, i) => v + ((v - b[i]) * d) / len);
}
// Audited openings in the current SVGs. These close hit regions only, never the displayed drawing.
const bridges = {
	// D204 and D203: top and bottom walls stop just short of their vertical partitions.
	22: [
		[
			[376.8, 41.2],
			[379.4, 41.2],
		],
		[
			[433.8, 2.2],
			[436.5, 2.2],
		],
	],
	// C阶202: one opening on the left and two along the top wall.
	23: [
		[
			[472.1, 367.7],
			[472.1, 378.2],
		],
		[
			[476.7, 310.3],
			[488.2, 310.3],
		],
		[
			[547.9, 310.3],
			[558.6, 310.3],
		],
	],
};
export function extract(id, p) {
	const lines = walls(p);
	const closed = faces(lines).map(clean);
	// Only extend along the line direction. Never dilate or offset a wall.
	const repaired = faces([
		...lines.map(([a, b]) => [extend(a, b, 1.2), extend(b, a, 1.2)]),
		...(bridges[id] || []),
	]).map(clean);
	const rooms = p.rooms.map((r) => {
		const anchor = [r.x, r.y],
			exact = closed.find((s) => inside(anchor, s)),
			fixed = repaired.find((s) => inside(anchor, s));
		if (!fixed) throw Error('Missing ' + r.name);
		const original = exact && Math.abs(area(exact) - area(fixed)) < 0.01 * area(fixed);
		return {
			name: r.name,
			x: r.x,
			y: r.y,
			shape: original ? exact : fixed,
			source: original ? 'svg' : 'svg-joined',
		};
	});
	for (const [i, r] of rooms.entries()) {
		assert(
			r.shape.length >= 3 && area(r.shape) > 1 && new Set(r.shape.map(String)).size === r.shape.length,
			r.name,
		);
		assert(
			r.shape.every(([x, y]) => x >= 0 && y >= 0 && x <= p.viewBox[2] && y <= p.viewBox[3]),
			r.name,
		);
		const union = clip.union([r.shape]);
		assert(
			union.length === 1 && union[0].length === 1 && Math.abs(area(union[0][0]) - area(r.shape)) < 1e-6,
			'Invalid polygon ' + r.name,
		);
		for (const other of rooms.slice(0, i)) {
			assert.equal(
				clip.intersection([r.shape], [other.shape]).length,
				0,
				'Overlapping rooms: ' + r.name + ' / ' + other.name,
			);
		}
		assert.deepEqual(
			rooms.filter((t) => inside([t.x, t.y], r.shape)).map((t) => t.name),
			[r.name],
			r.name,
		);
	}
	return rooms;
}
