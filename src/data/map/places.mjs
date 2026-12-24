// Coordinates in the June 2023 Changping plan (799 × 1171), not GPS.
export const categories = {
	teaching: '教学',
	study: '学习',
	food: '餐饮',
	dorm: '宿舍',
	sport: '运动',
	gate: '交通',
	scenery: '景观',
	service: '服务',
};
const study = '学习/自习室/自习地点推荐';
const sport = '生活/运动场馆与体育设施';
const summer = '生活/暑期生活指南昌平校区';
const dorm = '生活/宿舍楼介绍';
export const places = [
	['teaching-1', '第一教学楼', '教学', 474, 875, '一教 A座 B座 A楼 B楼', [study, summer], 1],
	['teaching-2', '第二教学楼', '教学', 440, 522, '二教 C座 D座 C楼 D楼', [study, summer], 2],
	['library', '图书馆', '学习', 501, 593, '图书 自习 借阅', ['学习/图书馆/图书馆使用指南', study]],
	['gym', '体育馆', '运动', 395, 985, '室内运动', [sport]],
	['zizhu', '紫竹餐厅', '餐饮', 236, 432, '紫竹食堂', [summer]],
	['lake', '柳湖', '景观', 410, 616, '湖边'],
	['south', '主校门', '交通', 458, 1081, '南门 校门'],
	['east', '东校门', '交通', 720, 681, '东门 校门'],
	['activity', '大学生活动中心', '服务', 336, 542, '大活 学生活动中心'],
	['track', '田径场', '运动', 264, 881, '操场 跑道 足球场', [sport]],
	['lab', '实验楼', '教学', 554, 744, '实验楼 A B C D E F', [summer]],
	['training', '工程训练中心', '教学', 575, 389, '工训中心 金工实习'],
	['sakura', '樱花苑', '宿舍', 228, 588, '樱花苑学生公寓 宿舍楼', [dorm]],
	['bamboo', '紫竹苑', '宿舍', 236, 316, '紫竹苑学生公寓 宿舍楼', [dorm]],
	['peak', '玉屏山', '景观', 398, 155, '山顶'],
	['park', '北化树园', '景观', 415, 390, '树园'],
	['alumni', '化育林', '景观', 245, 114, '校友林'],
	['courts', '室外球场', '运动', 236, 973, '球场', [sport]],
].map(([id, name, category, x, y, aliases, articles = [], building]) => ({
	id: 'cp-' + id,
	name,
	category,
	x,
	y,
	aliases,
	articles,
	building,
}));

export function relatedPlaces(docId) {
	return places.filter((p) => p.articles.includes(docId.replace(/^content\//, '')));
}

// Approximate footprints in the same coordinate system as both base layers.
export const footprints = {
	'cp-teaching-1': [
		[398, 850],
		[438, 864],
		[482, 866],
		[515, 858],
		[542, 846],
		[552, 868],
		[524, 888],
		[477, 904],
		[425, 894],
		[384, 874],
	],
	'cp-teaching-2': [
		[398, 505],
		[465, 483],
		[474, 507],
		[451, 514],
		[455, 530],
		[480, 523],
		[486, 540],
		[422, 560],
		[417, 546],
		[404, 549],
	],
	'cp-library': [
		[467, 565],
		[522, 550],
		[535, 593],
		[521, 602],
		[521, 628],
		[463, 626],
	],
	'cp-gym': [
		[358, 993],
		[401, 943],
		[436, 972],
		[393, 1021],
	],
	'cp-zizhu': [
		[190, 414],
		[263, 414],
		[263, 448],
		[190, 448],
	],
	'cp-activity': [
		[303, 527],
		[349, 522],
		[362, 549],
		[318, 570],
	],
};
