[English](README.md) | [简体中文](README.zh-CN.md)

# DreamVideo

把一句创意做成可以逐镜审阅的短片。在本地画布上检查故事板，确认后生成首帧、中间帧和尾帧，再选定时长与模型生成视频。

[安装](#安装) · [快速开始](#快速开始) · [管理多个项目](#管理多个项目) · [常用命令](#常用命令)

![从故事板和关键帧到成片的示例](docs/media/hero.gif)

<details>
<summary>查看命令行与画布配合的演示</summary>

![在终端创建镜头并在浏览器里审阅](docs/media/ui.gif)

</details>

Codex、Claude Code 或 Cursor 可以协助拆分镜头。项目和生成文件保存在本机，生成请求会发送到所选服务并可能消耗额度。

## 核心能力

- 默认使用 Dreamina `5.0` 生成故事板和关键帧，使用 `seedance2.5` 生成视频。
- 每个场景使用首帧、中间帧、尾帧三张参考图，增强人物和场景连续性。
- 支持 9:16、1:1、16:9、4:3、3:4 等画幅。
- 本地浏览器审阅界面，可编辑 Prompt、切换 Provider、单独生成镜头。
- 图片支持 Dreamina、Codex 或 Grok，视频支持 Dreamina 或 Grok。
- Dreamina 使用官方 CLI OAuth 登录，不需要把 API Key 写入项目。
- 旧版项目自动迁移，视频节点带有明确的 Provider 配置。

## 工作方式

```text
Storyboard（完整多格故事板）
  └── Scene（一个 6 秒或 10 秒的镜头）
        ├── First frame
        ├── Middle frame
        ├── Last frame
        └── Video（Dreamina multimodal2video）
```

默认的视频调用等价于：

```bash
dreamina multimodal2video \
  --image first.png \
  --image middle.png \
  --image last.png \
  --model_version seedance2.5 \
  --video_resolution 720p \
  --ratio 9:16 \
  --duration 6 \
  --prompt "..."
```

任务提交后，画布会等待异步生成完成、下载视频，并保存到 `canvas/assets/`。

## 环境要求

- Node.js 20+
- Dreamina 官方 CLI
- 可使用 Seedance 2.5 的 Dreamina VIP 账号
- 可选：Codex CLI，作为图片备用 Provider
- 可选：Grok Build CLI，作为图片或视频的备用 Provider

## 安装

```bash
git clone https://github.com/realruian/dream-video.git
cd dream-video
npm install
```

登录 Dreamina：

```bash
dreamina login
```

部分账号首次使用 Seedance 2.5 时，需要先在即梦网页端完成一次模型确认生成。

## 快速开始

初始化项目：

```bash
npm run dream-video -- init "我的短片"
```

启动本地审阅画布：

```bash
npm run dream-video -- serve --no-open
```

在浏览器打开 <http://localhost:4180>。保持服务运行，在第二个终端进入同一个仓库目录，执行后续命令。

添加故事板：

```bash
npm run dream-video -- add image \
  --provider dreamina \
  --aspect 9:16 \
  --id img-1 \
  --prompt "用于竖屏叙事短片的 8 格电影故事板。主角是一名穿红色风衣的年轻女性，她在雨夜车站寻找走失的小狗。8 个分镜按从左到右、从上到下的顺序表现发现线索、追赶和重逢。写实电影风格，冷蓝色雨夜，暖黄色站台灯，构图清晰，人物外貌和服装统一。画面中不出现文字、字幕、标识或水印。"

npm run dream-video -- storyboard set img-1
npm run dream-video -- run --shot img-1
```

**先审阅故事板。** 在画布上检查人物、构图和镜头顺序。满意后再运行下面的确认命令。

```bash
npm run dream-video -- storyboard confirm img-1
```

**创建第一个镜头。** 示例取前两格，预留 10 秒。单格动作建议 6 秒，两格建议 10 秒，三格及以上建议拆成多个镜头。

```bash
npm run dream-video -- scene add --name "Opening" --panels 1-2 --duration 10
npm run dream-video -- run --shot img-2
npm run dream-video -- run --shot img-3
npm run dream-video -- run --shot img-4
npm run dream-video -- video review vid-1
```

**再确认视频设置。** 查看三张参考帧和命令输出中的提示词、模型、分辨率、时长。以下编号适用于新项目，已有项目请先用 `npm run dream-video -- status` 核对编号。

```bash
npm run dream-video -- video confirm vid-1 --duration 10
npm run dream-video -- run --shot vid-1
```

未确认的阶段会被跳过，`--force` 也不会绕过审阅。修改故事板、参考帧或视频设置后，请重新审阅受影响的镜头。

## 管理多个项目

每个项目使用独立的根目录。`init` 遇到已有的 `canvas/project.json` 会停止。继续已有项目时跳过第一行，后续每条命令都带上同一个 `--root`。

```bash
npm run dream-video -- init "Station" --root ../station
npm run dream-video -- status --root ../station
npm run dream-video -- serve --root ../station --port 4181 --no-open
```

第二个画布位于 <http://localhost:4181>。素材保存在 `../station/canvas/assets/`。

## 常用命令

在仓库中执行时，可把表中的 `dream-video` 换成 `npm run dream-video --`。

| 命令 | 用途 |
|---|---|
| `dream-video init [name]` | 创建 `canvas/project.json` |
| `dream-video storyboard set <id>` | 设置主故事板 |
| `dream-video storyboard confirm [id]` | 确认已生成的故事板，放行关键帧阶段 |
| `dream-video scene add ...` | 创建三张关键帧和一个视频节点 |
| `dream-video video review <id>` | 显示参考帧、Prompt、模型、分辨率、时长和推荐值 |
| `dream-video video confirm <id>` | 确认视频设置，放行该视频生成 |
| `dream-video add image ...` | 添加自由图片节点 |
| `dream-video add video ...` | 添加自由视频节点 |
| `dream-video set <id> --prompt ...` | 修改 Prompt 并标记为 pending |
| `dream-video run [--shot id]` | 生成已满足条件的待处理镜头，或指定单个镜头 |
| `dream-video status` | 查看项目和生成状态 |
| `dream-video serve --no-open` | 启动本地审阅界面 |

可在 `scene add` 中用 `--provider` 选择图片服务，用 `--video-provider` 选择视频服务。两者默认均为 Dreamina。

<details>
<summary>可选练习 · 用已有的三帧创建独立视频节点</summary>

下面的命令复用示例中的参考帧，不会立即生成视频。请用命令返回的新编号单独审阅和确认。

```bash
npm run dream-video -- add video --from img-2 --refs img-3,img-4 --provider dreamina --duration 6 --prompt "用 6 秒从首帧平稳推进到中间帧，再停在尾帧，保持人物和光线一致。"
```

</details>

## Dreamina 配置

默认配置：

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `CANVAS_DREAMINA_BIN` | `dreamina` | Dreamina CLI 路径 |
| `CANVAS_DREAMINA_IMAGE_MODEL` | `5.0` | 故事板和关键帧图片模型 |
| `CANVAS_DREAMINA_IMAGE_RESOLUTION` | `2k` | 图片输出分辨率 |
| `CANVAS_DREAMINA_MODEL` | `seedance2.5` | 视频模型 |
| `CANVAS_DREAMINA_RESOLUTION` | `720p` | 输出分辨率 |
| `CANVAS_DREAMINA_POLL_SECONDS` | `900` | 最长轮询时间 |

可写入所选项目根目录的 `.env.local`。同名变量优先使用已有环境变量，其次是 `.env`，再其次是 `.env.local`。

```dotenv
CANVAS_DREAMINA_IMAGE_MODEL=5.0
CANVAS_DREAMINA_IMAGE_RESOLUTION=2k
CANVAS_DREAMINA_MODEL=seedance2.5
CANVAS_DREAMINA_RESOLUTION=720p
CANVAS_DREAMINA_POLL_SECONDS=900
```

不要提交登录凭据、Token、`.env` 或 `.env.local`。

## 项目文件

```text
canvas/
├── project.json     # Prompt、场景、依赖和状态
└── assets/          # 生成的图片和视频
```

`canvas/` 默认不会提交到 Git。你可以按自己的协作需求调整忽略策略，但不要意外发布真人参考照片或未授权素材。

## 开发与验证

```bash
npm test
npm run typecheck
```

测试不会调用模型，也不会消耗 Dreamina 积分。

## 当前限制

- 画布目前将单个场景限制为 6 秒或 10 秒。
- Seedance 2.5 在当前 CLI 中最高输出 720p。
- 视频生成前，所有参考关键帧必须已经生成完成。
- 故事板与视频设置均有强制人工确认门禁；全量运行不会跨过待确认阶段。
- 一个视频只承载一个连续场景。涉及 3 格及以上叙事分镜时，建议拆成多个镜头。
- 多场景成片仍需使用剪辑工具进行拼接、配乐和字幕处理。

## License 与致谢

本项目基于 [AsadMoulviDev/reel-video](https://github.com/AsadMoulviDev/reel-video) 开发，原项目及本项目均遵循 MIT License。原版权声明和许可文本保留在 [LICENSE](LICENSE) 中。

Dreamina、Seedance、Codex 和 Grok 是其各自权利人的产品或商标；本项目与这些平台不存在官方从属关系。
