import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rows, link, readRoute, search } from '../src/utils/map.mjs';
import { places, categories } from '../src/data/map/places.mjs';

const restore = (item) => readRoute(new URL(link(item), 'https://example.org').searchParams);
test('All searchable rooms and facilities point to a matching floor and restore from a URL', () => {
	const plans = new Set(rows.map((r) => r.plan));
	assert.equal(plans.size, 10);
	for (const id of plans) {
		const plan = JSON.parse(readFileSync('public/maps/floors/' + id + '.json'));
		assert(plan.geom.length > 0);
		const items = rows.filter((r) => r.plan === id);
		assert.equal(items.length, plan.rooms.length + plan.facilities.length);
		for (const item of items) {
			assert.deepEqual(restore(item), item);
			if (item.room) {
				assert.deepEqual(search(item.name), [item]);
				assert(plan.rooms.some((r) => r.name === item.room && r.shape.length >= 3));
			} else assert.equal(plan.facilities[item.facility - 1].name, item.name);
		}
	}
});
test('Distinct matches, stair lecture halls and unknown rooms', () => {
	for (const q of ['B-101', 'Ｂ１０１', 'B1-101', '北校区B101']) assert.equal(search(q)[0].room, 'B101');
	assert.equal(search('A阶-101')[0].floor, 2);
	assert.equal(search('一教A-306')[0].name, 'A306');
	assert(search('101').length > 1);
	assert.equal(search('F-304').length, 0);
	assert.equal(search('二教B101').length, 0);
	assert.equal(search('卫生间')[0].name, '厕所');
	assert(readRoute(new URLSearchParams('room=101')).query);
	assert(readRoute(new URLSearchParams('place=cp-library&floor=2')).error);
});
test('Unique place IDs and category links', () => {
	assert.equal(new Set(places.map((p) => p.id)).size, places.length);
	for (const place of places) {
		assert.equal(restore({ place }).place, place);
		assert(Object.values(categories).includes(place.category));
		assert(place.x > 0 && place.x < 799 && place.y > 0 && place.y < 1171);
	}
	for (const category of Object.keys(categories)) assert.deepEqual(restore({ category }), { category });
});
