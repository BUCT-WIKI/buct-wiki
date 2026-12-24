import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { extract } from './svg-rooms.mjs';

// Only load a trusted buct-ass checkout. No course, account or schedule data is imported.
const root = process.argv[2];
if (!root) throw Error('Usage: node scripts/import-floorplans.mjs <buct-ass directory>');
const { plans } = createRequire(import.meta.url)(resolve(root, 'miniprogram/data/floorplans.js'));
const seen = new Set();
const index = {};
const files = new Map();
for (const { id, floor, building, viewBox, geom, rooms, pois } of plans) {
	assert.match(id, /^[12][1-5]$/);
	assert(!files.has(id) && Number(id[1]) === Number(floor));
	assert.equal(building, id[0] === '1' ? '第一教学楼' : '第二教学楼');
	assert(viewBox[0] === 0 && viewBox[1] === 0 && viewBox[2] > 0 && viewBox[3] > 0);
	const inside = ([x, y]) =>
		Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x <= viewBox[2] && y <= viewBox[3];
	const anchors = rooms.map(({ name, cx, cy }) => {
		assert(!seen.has(name) && inside([cx, cy]), name);
		seen.add(name);
		return { name, x: cx, y: cy };
	});
	const areas = extract(id, { viewBox, geom, rooms: anchors });
	const facilities = pois.map(({ s, x, y }) => {
		assert(inside([x, y]));
		return { name: s, x, y };
	});
	index[id] = { rooms: areas.map((r) => r.name), facilities: facilities.map((p) => p.name) };
	files.set(id, { viewBox, geom, rooms: areas, facilities });
}
assert.equal(files.size, 10);
mkdirSync('public/maps/floors', { recursive: true });
mkdirSync('src/data/map', { recursive: true });
for (const [id, plan] of files)
	writeFileSync('public/maps/floors/' + id + '.json', JSON.stringify(plan) + '\n');
writeFileSync('src/data/map/floors.json', JSON.stringify(index, null, 2) + '\n');
console.log(files.size, 'floors,', seen.size, 'rooms');
