import floors from '../data/map/floors.json' with { type: 'json' };
import { categories, places } from '../data/map/places.mjs';

export const rows = Object.entries(floors).flatMap(([plan, data]) => {
	const place = places.find((p) => p.building === Number(plan[0]));
	const base = { place, floor: Number(plan[1]), plan };
	return [
		...data.rooms.map((name) => ({ ...base, name, room: name })),
		...data.facilities.map((name, i) => ({ ...base, name, facility: String(i + 1) })),
	];
});

export function normalize(text) {
	return text
		.normalize('NFKC')
		.toUpperCase()
		.replace(/[\s_—–-]/g, '');
}

export function search(text) {
	const key = normalize(text);
	if (!key) return [];
	const query = key
		.replace(/^(北京化工大学)?(昌平校区|北校区)?/, '')
		.replace(/^(第一教学楼|第二教学楼|一教|二教)/, '')
		.replace(/(教室|室)$/, '');
	const roomKey = query.replace(/^([ABCD])座?楼?/, '$1').replace(/^([ABCD])\d(\d{3})$/, '$1$2');
	const building = /^(第一教学楼|一教)/.test(key) ? 1 : /^(第二教学楼|二教)/.test(key) ? 2 : 0;
	const matched = places
		.filter((p) => normalize(p.name + ' ' + p.aliases + ' ' + p.category).includes(key))
		.map((place) => ({ place, name: place.name }));
	if (!query) return matched;
	const indoor = rows.filter((row) => {
		if (building && row.place.building !== building) return false;
		if (row.room)
			return /^\d+$/.test(roomKey) ? row.room.endsWith(roomKey) : row.room.startsWith(roomKey);
		return row.name.includes(query.replace(/卫生间|洗手间|公厕/, '厕所'));
	});
	const exact = indoor.filter((r) => r.room === roomKey);
	return exact.length ? exact : [...matched, ...indoor];
}

export function readRoute(params) {
	const error = { error: '没有找到此位置，请重新搜索' };
	if (params.has('campus') && params.get('campus') !== 'changping') return error;
	if (params.has('room')) {
		const room = params.get('room');
		const candidates = search(room).filter((r) => r.room);
		if (candidates.length === 1) return candidates[0];
		return candidates.length ? { query: room } : error;
	}
	if (params.has('place')) {
		const place = places.find((p) => p.id === params.get('place'));
		if (!place) return error;
		if (!params.has('floor')) return { place };
		const floor = Number(params.get('floor'));
		const plan = String(place.building) + floor;
		if (!floors[plan]) return error;
		if (params.has('facility'))
			return rows.find((r) => r.plan === plan && r.facility === params.get('facility')) || error;
		return { place, floor, plan };
	}
	const category = params.get('category');
	return Object.hasOwn(categories, category) ? { category } : {};
}

export function link({ place, floor, room, category, facility }) {
	const p = new URLSearchParams();
	if (room) {
		p.set('campus', 'changping');
		p.set('room', room);
	} else if (place) {
		p.set('place', place.id);
		if (floor) p.set('floor', floor);
		if (facility) p.set('facility', facility);
	} else if (category) p.set('category', category);
	return '/map/' + (p.size ? '?' + p : '');
}
