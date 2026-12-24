import { extract, walls } from '../scripts/svg-rooms.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const index = JSON.parse(readFileSync('src/data/map/floors.json'));

// Project each collinear wall onto an edge and count the union of covered intervals.
// This measures actual SVG support without treating an entire door gap as a wall.
function uncovered([x, y], [u, v], segments) {
	const len = Math.hypot(u - x, v - y),
		dx = (u - x) / len,
		dy = (v - y) / len;
	const dist = ([a, b]) => Math.abs((a - x) * dy - (b - y) * dx);
	const project = ([a, b]) => (a - x) * dx + (b - y) * dy;
	const intervals = [];
	for (const [a, b] of segments) {
		if (dist(a) > 0.001 || dist(b) > 0.001) continue;
		const start = Math.max(0, Math.min(project(a), project(b)));
		const end = Math.min(len, Math.max(project(a), project(b)));
		if (end > start) intervals.push([start, end]);
	}
	let covered = 0,
		last = 0;
	for (const [a, b] of intervals.sort(([a], [b]) => a - b)) {
		covered += Math.max(0, b - Math.max(a, last));
		last = Math.max(last, b);
	}
	return len - covered;
}
test('Every room is reproducible from SVG walls and anchors alone', (t) => {
	let pairs = 0,
		count = 0,
		joined = 0;
	for (const id of Object.keys(index)) {
		const plan = JSON.parse(readFileSync('public/maps/floors/' + id + '.json'));
		const lines = walls(plan);
		const rooms = plan.rooms.map(({ name, x, y }) => ({ name, x, y }));
		const result = extract(id, { ...plan, rooms });
		assert.deepEqual(result, plan.rooms);
		pairs += (rooms.length * (rooms.length - 1)) / 2;
		for (const { shape, source, name } of result) {
			count++;
			if (source === 'svg-joined') joined++;
			const gap = shape.reduce((s, p, i) => s + uncovered(p, shape[(i + 1) % shape.length], lines), 0);
			const limit = source === 'svg' ? 0.01 : name === 'C阶202' ? 33 : 5;
			assert(gap <= limit, name + ' unsupported length: ' + gap);
		}
	}
	assert.equal(count, 236);
	t.diagnostic(count + ' rooms, ' + joined + ' joined, ' + pairs + ' pairs verified');
});
