<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus, Scan, Layers, Maximize, Minimize } from 'lucide-vue-next';
import { places, categories, footprints } from '../../data/map/places.mjs';
import { rows } from '../../utils/map.mjs';

const props = defineProps(['route', 'expanded']);
const emit = defineEmits(['open', 'expand', 'pan']);
const host = ref(null),
	original = ref(false),
	error = ref(''),
	loading = ref(false);
let map,
	resize,
	base,
	plan,
	current,
	request,
	markers = [];
const point = (x, y) => [-y, x];
const bounds = (w, h) => [
	[-h, 0],
	[0, w],
];
const group = L.layerGroup();
const svg = (tag, attrs) => {
	const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	return el;
};

function fit(reset = false) {
	const { place, floor, room, facility } = props.route;
	const [w, h] = plan ? plan.viewBox.slice(2) : [799, 1171];
	let region = bounds(w, h);
	if (!floor && !original.value && !reset) {
		const size = map.getSize();
		const height = size.x < 540 ? 680 : 850;
		region = [point(190, 609 - height / 2), point(698, 609 + height / 2)];
	}
	map.fitBounds(region, { padding: [12, 12], animate: false });
	if (reset) return;
	if (room || facility) {
		const r = room ? plan?.rooms.find((r) => r.name === room) : plan?.facilities[Number(facility) - 1];
		if (r) map.setView(point(r.x, r.y), Math.min(4, map.getZoom() + 1.65), { animate: false });
	} else if (!floor && place) {
		map.setView(point(place.x, place.y), Math.max(1, map.getZoom() + 1), { animate: false });
	}
}

function labelLayout() {
	const used = [];
	const size = map.getSize();
	for (const { marker, place } of markers) {
		const el = marker.getElement();
		if (!el) continue;
		const { x, y } = map.latLngToContainerPoint(marker.getLatLng());
		const w = 24 + place.name.length * 6.5;
		const clipped = x < w || x > size.x - w || y < 20 || y > size.y - 34;
		const covered =
			(y < 85 && (x < 60 + w || x > size.x - 155 - w)) ||
			(y > size.y - 174 && x > size.x - 60 - w);
		const hide = place !== props.route.place && (clipped || covered ||
			used.some((p) => Math.abs(p.x - x) < w + p.w && Math.abs(p.y - y) < 36));
		el.classList.toggle('dot', hide);
		if (!hide) used.push({ x, y, w });
	}
}

function outdoor(route) {
	const selected = route.place;
	const list = places.filter((p) => !route.category || p.category === categories[route.category]);
	list.sort((a, b) => Number(b === selected) - Number(a === selected));
	for (const place of list) {
		const active = selected === place;
		if (footprints[place.id]) {
			L.polygon(
				footprints[place.id].map(([x, y]) => point(x, y)),
				{
					color: '#006998',
					weight: 2,
					opacity: active ? 1 : 0,
					fillOpacity: active ? 0.22 : 0,
				},
			)
				.on('click', () => emit('open', { place }))
				.addTo(group);
		}
		const label = document.createElement('span');
		label.textContent = place.name;
		label.dataset.category = place.category;
		const marker = L.marker(point(place.x, place.y), {
			icon: L.divIcon({
				html: label,
				className: 'place-pin' + (active ? ' active' : ''),
				iconSize: [0, 0],
			}),
			title: place.name,
			zIndexOffset: active ? 2000 : 0,
			autoPanOnFocus: false,
		}).addTo(group);
		marker.on('click', () => emit('open', { place }));
		marker.getElement().setAttribute('aria-label', place.name);
		markers.push({ marker, place });
	}
	if (route.category && markers.length > 1) {
		map.fitBounds(L.latLngBounds(markers.map((m) => m.marker.getLatLng())), {
			padding: [68, 64],
			maxZoom: 1.5,
			animate: false,
		});
	} else if (route.category && markers.length === 1) map.setView(markers[0].marker.getLatLng(), 1.25);
	else fit();
	labelLayout();
}

function indoor(route) {
	const drawing = svg('svg', { viewBox: plan.viewBox.join(' '), 'aria-label': '楼层平面图' });
	for (const { d, f } of plan.geom) {
		drawing.append(
			svg('path', {
				d,
				fill: f ? 'currentColor' : 'none',
				stroke: f ? 'none' : 'currentColor',
				'stroke-width': 0.9,
				'stroke-linejoin': 'round',
			}),
		);
	}
	const entries = rows.filter((r) => r.plan === route.plan);
	for (const room of plan.rooms) {
		const active = route.room === room.name;
		const area = svg('polygon', {
			points: room.shape.map((p) => p.join(',')).join(' '),
			class: 'room' + (active ? ' selected' : ''),
		});
		const title = svg('title', {});
		title.textContent = room.name;
		area.append(title);
		L.DomEvent.on(area, 'click', (e) => {
			if (map.dragging.moved()) return;
			L.DomEvent.stop(e);
			emit(
				'open',
				entries.find((r) => r.room === room.name),
			);
		});
		drawing.append(area);
	}
	const selected = route.facility && plan.facilities[Number(route.facility) - 1];
	if (selected)
		drawing.append(svg('circle', { cx: selected.x, cy: selected.y, r: 12, class: 'selected' }));
	L.svgOverlay(drawing, bounds(...plan.viewBox.slice(2)), {
		interactive: true,
		className: 'drawing',
	}).addTo(group);
	fit();
}

async function render() {
	const route = props.route;
	const key = route.plan || (original.value ? 'jpg' : 'svg');
	request?.abort();
	request = new AbortController();
	const { signal } = request;
	error.value = '';
	loading.value = false;
	group.clearLayers();
	markers = [];
	if (key !== current) {
		base?.remove();
		base = null;
		plan = null;
		current = null;
		if (route.plan) {
			loading.value = true;
			try {
				const res = await fetch('/maps/floors/' + key + '.json', { signal });
				if (!res.ok) throw Error();
				plan = await res.json();
			} catch {
				if (!signal.aborted) error.value = '楼层图加载失败';
				return;
			} finally {
				if (!signal.aborted) loading.value = false;
			}
		} else {
			base = L.imageOverlay('/maps/changping.' + key, bounds(799, 1171), { alt: '昌平校区示意图' })
				.on('error', () => {
					error.value = '总图加载失败';
					current = null;
				})
				.addTo(map);
		}
		current = key;
	}
	const [w, h] = plan ? plan.viewBox.slice(2) : [799, 1171];
	map.stop();
	map.setMaxBounds(null);
	map.invalidateSize({ animate: false });
	if (plan) indoor(route);
	else outdoor(route);
	// Apply limits only after fitting. An initial animated pan would displace the chosen point.
	map.setMaxBounds([
		[h / 2, -w / 2],
		[-1.5 * h, 1.5 * w],
	]);
}

onMounted(() => {
	map = L.map(host.value, {
		crs: L.CRS.Simple,
		attributionControl: false,
		zoomControl: false,
		minZoom: -3,
		maxZoom: 5,
		zoomSnap: 0,
		zoomDelta: 0.65,
		zoomAnimation: false,
		fadeAnimation: false,
		maxBoundsViscosity: 1,
	}).setView([0, 0], 0);
	group.addTo(map);
	map.on('zoomend moveend resize', labelLayout);
	map.on('dragstart', () => emit('pan'));
	resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
	resize.observe(host.value);
	render();
});
watch([() => props.route, original], render);
onBeforeUnmount(() => {
	request?.abort();
	resize?.disconnect();
	map?.remove();
});
</script>

<template>
	<section class="viewport" :class="{ inside: route.floor, paper: original && !route.floor }">
		<div ref="host" class="canvas" aria-label="互动地图"></div>
		<div class="map-top">
			<button v-if="!route.floor" @click="original = !original">
				<Layers />{{ original ? '示意图' : '原图' }}
			</button>
			<button @click="emit('expand')" :aria-label="expanded ? '退出全屏' : '全屏查看'">
				<Minimize v-if="expanded" /><Maximize v-else />
			</button>
		</div>
		<div v-if="!route.floor" class="north">N<i></i></div>
		<div class="zoom">
			<button aria-label="放大" @click="map.zoomIn()"><Plus /></button>
			<button aria-label="缩小" @click="map.zoomOut()"><Minus /></button>
			<button aria-label="重置视野" @click="fit(true)"><Scan /></button>
		</div>
		<div v-if="route.floor" class="levels">
			<button
				v-for="n in 5"
				:key="n"
				:class="{ chosen: n === route.floor }"
				@click="emit('open', { place: route.place, floor: n })"
			>
				{{ n }}F
			</button>
		</div>
		<span v-if="error || loading" class="map-alert" role="status"
			>{{ error || '加载楼层图…' }} <button v-if="error" @click="render">重试</button></span
		>
		<small class="credit">{{
			route.floor ? '北化课表 · 楼层示意' : '据北校区工作办公室 2023.06 校园图 · 仅供参考'
		}}</small>
	</section>
</template>
