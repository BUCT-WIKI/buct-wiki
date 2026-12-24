<script setup>
import { computed, shallowRef, ref, onMounted, onUnmounted } from 'vue';
import {
	ArrowLeft,
	ArrowUpRight,
	BookOpen,
	Check,
	ChevronRight,
	CircleHelp,
	Copy,
	DoorOpen,
	Dumbbell,
	GraduationCap,
	House,
	Landmark,
	Layers,
	Map,
	MapPin,
	Moon,
	Search,
	Sun,
	Trees,
	Utensils,
	X,
} from 'lucide-vue-next';
import MapCanvas from './MapCanvas.vue';
import { categories, places } from '../../data/map/places.mjs';
import { rows, readRoute, link, search } from '../../utils/map.mjs';
import './map.css';

defineProps(['articles']);
const icons = {
	教学: GraduationCap,
	学习: BookOpen,
	餐饮: Utensils,
	宿舍: House,
	运动: Dumbbell,
	交通: DoorOpen,
	景观: Trees,
	服务: Landmark,
};
const route = shallowRef({});
const query = ref(''),
	copied = ref(false),
	expanded = ref(false);
const dark = ref(matchMedia('(prefers-color-scheme: dark)').matches);
const sheet = ref(''),
	help = ref(null);
const place = computed(() => route.value.place);
const title = computed(() => route.value.name || place.value?.name);
const results = computed(() => search(query.value));
const visible = computed(() =>
	places.filter((p) => !route.value.category || p.category === categories[route.value.category]),
);
const local = computed(() => rows.filter((r) => r.plan === route.value.plan));
const facilities = computed(() => local.value.filter((r) => r.facility));
const rooms = computed(() =>
	local.value.filter((r) => r.room).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
);
const suggestions = computed(() => place.value?.articles || []);
const context = computed(() =>
	[place.value?.name, route.value.floor && route.value.floor + ' 层', route.value.name]
		.filter(Boolean)
		.filter((v, i, a) => a.indexOf(v) === i)
		.join(' · '),
);
function apply() {
	route.value = readRoute(new URLSearchParams(location.search));
	query.value = route.value.query || '';
	sheet.value = query.value ? 'tall' : route.value.place ? 'detail' : '';
	copied.value = false;
	document.title = (context.value || '昌平校区地图') + ' · BUCT Wiki';
}
function open(target = {}) {
	if (target.room || target.facility || (target.place && !target.floor)) expanded.value = false;
	const url = link(target);
	if (location.pathname + location.search !== url) history.pushState(null, '', url);
	apply();
	document.querySelector('.panel-body')?.scrollTo(0, 0);
}
function back() {
	if (query.value) {
		query.value = '';
		sheet.value = '';
		return;
	}
	open(route.value.floor ? { place: place.value } : {});
}
function key(e) {
	if (e.key === 'Escape' && !help.value?.open) {
		if (expanded.value) expanded.value = false;
		else back();
	}
}
async function share() {
	try {
		await navigator.clipboard.writeText(location.href);
		copied.value = true;
		setTimeout(() => (copied.value = false), 2000);
	} catch {
		window.prompt('复制位置链接', location.href);
	}
}
let start;
function end(e) {
	const dy = e.clientY - start;
	if (Math.abs(dy) < 8) sheet.value = sheet.value === 'tall' ? 'short' : 'tall';
	else sheet.value = dy < 0 ? 'tall' : 'short';
}
onMounted(() => {
	window.addEventListener('popstate', apply);
	window.addEventListener('keydown', key);
});
onUnmounted(() => {
	window.removeEventListener('popstate', apply);
	window.removeEventListener('keydown', key);
});
apply();
</script>

<template>
	<main :class="{ dark, expanded }" class="atlas">
		<header>
			<a class="brand" href="/" aria-label="BUCT Wiki 首页"><Map />BUCT Wiki</a>
			<h1>校园地图</h1>
			<span class="campus"><MapPin />昌平校区</span>
			<button aria-label="地图说明" @click="help.showModal()"><CircleHelp /></button>
			<button aria-label="切换明暗主题" @click="dark = !dark"><Sun v-if="dark" /><Moon v-else /></button>
			<a href="/" class="home">返回百科<ArrowUpRight /></a>
		</header>
		<MapCanvas
			:route="route"
			:expanded="expanded"
			@open="open"
			@expand="expanded = !expanded"
			@pan="sheet = 'short'"
		/>
		<section class="panel" :class="sheet">
			<button
				class="handle"
				aria-label="调整面板高度"
				@pointerdown="
					start = $event.clientY;
					$event.target.setPointerCapture($event.pointerId);
				"
				@pointerup="end"
			></button>
			<div class="search">
				<Search />
				<input
					type="search"
					placeholder="搜索地点、教室或设施"
					aria-label="搜索地图"
					v-model="query"
					@input="sheet = query ? 'tall' : ''"
					@focus="sheet = 'tall'"
					@keydown.enter="!$event.isComposing && results.length === 1 && open(results[0])"
				/>
				<button v-if="query" aria-label="清空搜索" @click="back"><X /></button>
			</div>
			<div class="panel-body">
				<template v-if="query.trim()">
					<h3>
						搜索结果 <small>{{ results.length }} 项</small>
					</h3>
					<p v-if="!results.length">没有找到匹配地点。试试“一教”、“B301”或“电梯”。</p>
					<button class="row" v-for="(r, i) in results" :key="i" @click="open(r)">
						<i :data-category="r.place.category"
							><component :is="r.room ? DoorOpen : r.facility ? MapPin : icons[r.place.category]"
						/></i>
						<span
							>{{ r.name
							}}<small
								>{{ r.floor ? r.place.name + ' · ' + r.floor + ' 层' : r.place.category
								}}{{ r.facility ? ' · 点位 ' + r.facility : '' }}</small
							></span
						><ChevronRight />
					</button>
				</template>
				<template v-else-if="place">
					<button class="back" @click="back">
						<ArrowLeft />{{ route.floor ? '返回' + place.name : '校园总览' }}
					</button>
					<h2>
						{{ title }} <small v-if="route.floor">{{ route.floor }}F</small
						><button aria-label="复制位置链接" @click="share"><Check v-if="copied" /><Copy /></button>
					</h2>
					<p v-if="route.floor">
						{{ place.name }} · {{ rooms.length }} 间教室
					</p>
					<p v-else>{{ place.category }} · {{ place.aliases }}</p>
					<template v-if="place.building">
						<button v-if="!route.floor" class="primary" @click="open({ place, floor: 1 })">
							<Layers />查看室内地图<ChevronRight />
						</button>
						<div class="floors">
							<button
								v-for="n in 5"
								:key="n"
								:class="{ chosen: n === route.floor }"
								@click="open({ place, floor: n })"
							>
								{{ n }}F
							</button>
						</div>
					</template>
					<template v-if="route.floor">
						<h3>本层教室</h3>
						<div class="rooms">
							<button
								v-for="r in rooms"
								:key="r.room"
								:class="{ chosen: r.room === route.room }"
								@click="open(r)"
							>
								{{ r.name }}
							</button>
						</div>
						<h3>公共设施</h3>
						<div class="rooms">
							<button
								v-for="r in facilities"
								:key="r.facility"
								:class="{ chosen: r.facility === route.facility }"
								@click="open(r)"
							>
								{{ r.name }} {{ r.facility }}
							</button>
						</div>
					</template>
					<h3 v-if="suggestions.some((id) => articles[id])">相关百科</h3>
					<template v-for="id in suggestions" :key="id"
						><a v-if="articles[id]" class="article" :href="articles[id].url"
							><BookOpen />{{ articles[id].title }}<ChevronRight /></a
					></template>
					<a class="back" :href="'/feedback/?page=/map/&location=' + encodeURIComponent(context)"
						>反馈位置错误<ArrowUpRight
					/></a>
				</template>
				<template v-else>
					<p v-if="route.error" role="alert">{{ route.error }}</p>
					<div class="categories">
						<button
							v-for="(cat, id) in categories"
							:key="id"
							:class="{ filter: route.category === id }"
							@click="open({ category: route.category === id ? null : id })"
						>
							<i :data-category="cat"><component :is="icons[cat]" /></i>{{ cat }}
						</button>
					</div>
					<h3>
						{{ route.category ? categories[route.category] + '地点' : '校园地点'
						}}<small>{{ visible.length }} 处</small
						><button v-if="route.category" @click="open()">全部</button>
					</h3>
					<button class="row" v-for="p in visible" :key="p.id" @click="open({ place: p })">
						<i :data-category="p.category"><component :is="icons[p.category]" /></i>
						<span
							>{{ p.name
							}}<small>{{
								p.building ? p.aliases.split(' ').slice(1, 3).join(' / ') + ' · 5 层' : p.category
							}}</small></span
						>
						<em v-if="p.building">室内图</em><ChevronRight />
					</button>
				</template>
			</div>
		</section>
		<dialog ref="help">
			<h2>
				地图说明<button aria-label="关闭" @click="help.close()"><X /></button>
			</h2>
			<p>
				搜索教室编号或设施，选择结果查看所在楼层。用双指或滚轮缩放，拖动浏览。手机上可以拖动面板顶部的横条。
			</p>
			<p>
				校园示意图参考北校区工作办公室 2023 年 6
				月校园图，建筑和道路为概略位置。切换到原图可对照查看。本图不提供实时定位和路线导航。
			</p>
			<p>一教、二教共 10 张楼层图来自北化课表。高亮沿图纸墙线绘制，门洞处补线闭合。实际位置请以现场标识为准。</p>
			<a class="back" href="/maps/changping.jpg" target="_blank" rel="noopener"
				>查看校园原图<ArrowUpRight
			/></a>
		</dialog>
	</main>
</template>
