# Buct Wiki

## 简介
Buct Wiki是一个由北京化工大学（Beijing University of Chemistry Technology）学生网络中心（SNC, Student Network Center）社团成员自主维护的百科网站。

## 昌平校区地图

启动开发服务器后进入 `/map/`。例如 `/map/?campus=changping&room=B301`
会定位到教室，`/map/?place=cp-teaching-2&floor=3` 会打开二教三层。
地图只使用静态文件。没有克隆正文时仍可使用地图，相关百科链接会自动隐藏。

- 校园示意图与对照原图位于 `public/maps/`。点位以 799 × 1171 原图左上角为原点，
  向右、向下为正方向。底图来自正文仓库的《宿舍楼介绍》，标注日期为 2023 年 6 月。
  位置和道路仅作示意，发布前请核对资料使用许可和校园现状。
- 在 `src/data/map/places.mjs` 维护地点、别名、文章路径及建筑轮廓。
  请保留已发布的地点 ID，以免分享链接失效。
- 室内图来自北化课表 buct-ass 的 `miniprogram/data/floorplans.js`，
  初始导入版本为 `dfc3832`。只在更新图纸时需要该仓库。使用受信任的本地副本，
  在 Wiki 根目录运行下列命令，将示例路径替换为实际目录。

```powershell
node scripts/import-floorplans.mjs ../buct-ass
node --test tests/map.test.mjs tests/svg-rooms.test.mjs
pnpm build
```

更新图纸后同时检查并提交 `src/data/map/floors.json` 和 `public/maps/floors/`。
楼层以图纸为准。导入器只读取教室名称和编号锚点，直接从最终显示的 SVG 墙线
提取房间，不读取旧版 PDF 轮廓。测试也可单独运行，无需小程序仓库。

`scripts/svg-rooms.mjs` 将墙线按交点切分，按方向追踪围住编号的最小封闭区域。
`svg` 代表使用原始闭合边界，`svg-joined` 代表沿墙端延伸最多 1.2 个图纸单位
或使用经过核对的开口补线。二教二层、三层的补线保存在该文件的 `bridges` 中，
只影响点击和高亮区域。更换图纸时请同步核对这些坐标，特别是 C阶202 的三个开口。
如果无法闭合、编号归属异常或同层房间发生面积重叠，导入会在写文件前停止。

# 文档规范

## MarkDown规范

文档遵循 [GitHub Flavored Markdown（GFM）](https://github.github.com/gfm/) 标准。

图片或其他资源请放置在当前文档同级目录的`assets/{{ 当前文档名 }}/`中，文件名需要有明确含义，例如

```text
校园生活/
├── 食堂.mdx
├── 宿舍.mdx
└── assets/
    ├── 食堂/
    │   ├── 食堂入口.jpg
    │   └── 菜单.png
    └── 宿舍/
        └── 宿舍环境.jpg
```

## FrontMatter规范

Frontmatter 位于文档开头的两行 `---` 之间，使用 YAML 语法。

| 字段 | 含义 | 值类型   | 是否必填 | 默认值 |
| --- | --- |-------| - | -- |
| `title` | 页面标题 | 字符串   | 是 | 无 |
| `description` | 页面内容的简短描述 | 字符串   | 否 | 无 |
| `template` | 页面布局 | 枚举字符串 | 否 | `doc` |
| `type` | 信息类型；非一般信息会在标题前显示对应标签 | 枚举字符串 | 否 | `general` |
| `tags` | 用于分类和检索页面的标签 | 无序列表  | 否 | 无 |
| `feedback` | 是否显示内容反馈入口 | 布尔值   | 否 | `true` |

### `template` 页面布局

| 值 | 含义 |
| --- | --- |
| `doc` | 标准文档页面，显示侧边栏 |
| `splash` | 宽屏页面，不显示侧边栏 |

### `type` 信息类型

| 值 | 含义 |
| --- | --- |
| `general` | 公开信息或一般信息 |
| `official` | 官方发布或可由官方来源确认的信息 |
| `experience` | 投稿者的个人经验或主观建议 |



示例：

```yaml
---
title: 学校官网
description: 北京化工大学学校官方网站汇总
type: official
tags:
  - 官网
  - 办事大厅
  - 教务系统
---
```
