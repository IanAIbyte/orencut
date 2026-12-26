# OrenCut

**OrenCut Studio 有 51 个静音视频动效，并内置从素材输入到成片输出的全自动剪辑引擎（AutoEdit）与本地 OpenFilm 剪辑工作台。** 按编号挑选组件，直接在浏览器预览、改标题或导出 MP4，或通过一条命令自动完成节拍分析、分镜编排、特效渲染与响度交付。

[打开 Studio](https://orenfang.github.io/orencut/studio.html) · [下载 27 号试用](https://github.com/OrenFang/orencut/releases/download/studio-v0.2.0/orencut-27.zip) · [下载接口](STUDIO-API.md) · [安装到 Codex](#在-codex-中使用)

![OrenCut 动效演示](docs/orencut-showcase.gif)

<details>
<summary>查看六张组件截图</summary>

![OrenCut 组件截图](docs/orencut-gallery.jpg)

</details>

## 动效一览

| 分类 | 数量 | 看片段 |
| --- | ---: | --- |
| 缩略图墙与选中卡移动 | 5 | [23 · 斜向缩略图墙分排滑动，标题逐字落下](previews/23.mp4) |
| 章节落版与双行大字 | 6 | [05 · 黑栏推进、紫色大章节号落下、白页标题揭示](previews/05.mp4) |
| 滚数、环形进度与图表 | 11 | [27 · 竖屏蓝白斜体大数字滚到 1000，黄签补入](previews/27.mp4) |
| 素材缩窗、文件聚焦与空间定位 | 6 | [19 · 地图固定，楼层与 L3 金签逐层定位](previews/19.mp4) |
| 列表、引文与投票逐项揭示 | 5 | [29 · 竖屏流程卡依次打勾，红章落下](previews/29.mp4) |

在 Studio 选中组件后，可下载单个 ZIP。解压后用新版桌面 Chrome 或 Edge 打开 `index.html`，组件画面和导出工具已随包提供。

## 在 Codex 中使用

下载或克隆仓库，将整个文件夹命名为 `orencut`。放到项目的 `.agents/skills/orencut/`，或放到 `~/.agents/skills/orencut/` 供所有项目使用。技能入口是 [SKILL.md](SKILL.md)。

> 用 $orencut 的 27 号滚数动效做一个竖屏片段。数字滚到 256，保留蓝白渐变，换成我的标题，输出静音 MP4。

## 在 Studio 使用

1. 搜索组件编号或按分类浏览，播放原始动效。
2. 填写自己的标题。一般组件可选择标题位置，27 号可改滚数目标、单位和补充说明。
3. 点 **导出 MP4**。用默认设置会直接保存原始静音 MP4。修改后由浏览器本地编码。

AI 可以读取 [组件目录 JSON](https://orenfang.github.io/orencut/catalog.json)，按 `id` 使用 `studioUrl`、`downloadUrl` 或 `previewUrl`。浏览器自动化方法见 [Studio 下载接口](STUDIO-API.md)。

## 全自动剪辑流水线（AutoEdit）

OrenCut 内置从原始素材（视频 / 图片 / 音频 / SRT 字幕）到成片 MP4 的全自动剪辑引擎（源码见 `src/auto-edit/` 与 `scripts/auto-edit.mjs`），集成 **5 套风格预设**、**10 种转场**、**8 种镜头运动**、**8 套电影调色与胶片质感**、**6 种动态字幕**、**音频节拍分析与卡点律动**、**自动音效对齐**，并可穿插嵌入 OrenCut 实时动效组件与导出 OpenFilm 工作台工程。

```sh
# 1. 从本地 video-shotcraft 同步贴图、免版权 BGM/SFX 与动态补充素材（可选）
npm run auto-edit:sync

# 2. 运行一键端到端示范（自动分析 BGM 节拍 + 渲染成片 + -14 LUFS 响度标准化）
npm run auto-edit:demo

# 3. 使用自己的素材自动剪辑
npm run auto-edit -- \
  --input ./my-clips --bgm ./bgm.mp3 --srt ./subs.srt \
  --preset cinematic --aspect 16:9 --orencut 35,38,46,49 \
  --loudnorm --output out/my-film.mp4

# 4. 在 Remotion Studio 中实时交互调节特效参数
npm run auto-edit:studio
```

## 开发原场景

原场景在 `src/scenes/`。已有完整工程素材的维护者可按 [原素材导入说明](VISUAL-ASSETS.md) 打开原工程。

## 许可证

项目代码采用 [MIT](LICENSE)。本地导入的字体和第三方画面适用各自的许可证。
