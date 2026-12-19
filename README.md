[English](README.md) | [简体中文](README.zh-CN.md)

# DreamVideo

Turn a short idea into a sequence you can review shot by shot. Approve the storyboard, generate first, middle and last frames, then check the timing and model before rendering each clip.

[Install](#installation) · [Quick start](#quick-start) · [Multiple projects](#multiple-projects) · [Commands](#common-commands)

![Example sequence from storyboard and keyframes to a finished clip](docs/media/hero.gif)

<details>
<summary>Watch the CLI and review canvas together</summary>

![Creating shots in the terminal and reviewing them in a browser](docs/media/ui.gif)

</details>

Codex, Claude Code or Cursor can help plan shots. Project files and generated media stay on your machine. Generation requests go to the selected provider and may use credits.

## Key Capabilities

- Uses Dreamina `5.0` for storyboards and keyframes and `seedance2.5` for video generation by default.
- Uses three reference images per scene (first, middle, and last frames) for stronger character and scene continuity.
- Supports `9:16`, `1:1`, `16:9`, `4:3`, and `3:4` aspect ratios.
- Includes a local browser review canvas to edit prompts, switch providers, and generate individual shots.
- Supports Dreamina, Codex, or Grok for images, and Dreamina or Grok for videos.
- Authenticates via the official Dreamina CLI OAuth login—no API keys stored in the project.
- Automatically migrates legacy projects and attaches explicit provider configuration to video nodes.

## How It Works

```text
Storyboard (full multi-panel storyboard)
  └── Scene (one 6- or 10-second shot)
        ├── First frame
        ├── Middle frame
        ├── Last frame
        └── Video (Dreamina multimodal2video)
```

The default video invocation is equivalent to:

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

After submitting a task, the canvas waits for asynchronous generation to finish, downloads the video, and saves it to `canvas/assets/`.

## Requirements

- Node.js 20+
- Official Dreamina CLI
- Dreamina VIP account with access to Seedance 2.5
- Optional: Codex CLI as a fallback image provider
- Optional: Grok Build CLI as a fallback image or video provider

## Installation

```bash
git clone https://github.com/realruian/dream-video.git
cd dream-video
npm install
```

Sign in to Dreamina:

```bash
dreamina login
```

Some accounts must complete a one-time model confirmation generation on the Dreamina web app before using Seedance 2.5 for the first time.

## Quick Start

Initialize a project:

```bash
npm run dream-video -- init "My Short Film"
```

Start the local review canvas:

```bash
npm run dream-video -- serve --no-open
```

Open <http://localhost:4180>. Leave the server running and open a second terminal in the same repository for the remaining commands.

Add a storyboard:

```bash
npm run dream-video -- add image \
  --provider dreamina \
  --aspect 9:16 \
  --id img-1 \
  --prompt "8-panel cinematic storyboard for a vertical narrative short film. The protagonist is a young woman in a red trench coat searching for her lost puppy at a rainy night train station. The 8 panels progress left-to-right, top-to-bottom showing discovering a clue, chasing, and reunion. Realistic cinematic style, cold blue rainy night, warm yellow platform lights, clear composition, consistent character appearance and outfit. No text, subtitles, logos, or watermarks."

npm run dream-video -- storyboard set img-1
npm run dream-video -- run --shot img-1
```

**Review the storyboard first.** Check the characters, composition and sequence on the canvas. Run this command only after approval.

```bash
npm run dream-video -- storyboard confirm img-1
```

**Create the opening shot.** This example uses the first two panels and allows 10 seconds. Start with 6 seconds for one panel or 10 seconds for two. Split three or more panels across multiple shots.

```bash
npm run dream-video -- scene add --name "Opening" --panels 1-2 --duration 10
npm run dream-video -- run --shot img-2
npm run dream-video -- run --shot img-3
npm run dream-video -- run --shot img-4
npm run dream-video -- video review vid-1
```

**Review the video settings.** Inspect the three frames and check the prompt, model, resolution and duration in the review output. These IDs assume a new project. Run `npm run dream-video -- status` to find IDs in an existing project.

```bash
npm run dream-video -- video confirm vid-1 --duration 10
npm run dream-video -- run --shot vid-1
```

Pending approvals block generation even with `--force`. After editing a storyboard, reference frame or video settings, review the affected shots again.

## Multiple projects

Give each project its own directory. `init` stops if `canvas/project.json` already exists. To resume, skip the first command and use the same `--root` on every subsequent command.

```bash
npm run dream-video -- init "Station" --root ../station
npm run dream-video -- status --root ../station
npm run dream-video -- serve --root ../station --port 4181 --no-open
```

Visit the second canvas at <http://localhost:4181>. Its media lives in `../station/canvas/assets/`.

## Common Commands

From a source checkout, replace `dream-video` in the table with `npm run dream-video --`.

| Command | Purpose |
|---|---|
| `dream-video init [name]` | Create `canvas/project.json` |
| `dream-video storyboard set <id>` | Set the primary storyboard |
| `dream-video storyboard confirm [id]` | Confirm a generated storyboard and unlock keyframes |
| `dream-video scene add ...` | Create three keyframes and one video node |
| `dream-video video review <id>` | Show reference frames, prompt, model, resolution, duration, and recommendation |
| `dream-video video confirm <id>` | Confirm video settings and unlock generation for that video |
| `dream-video add image ...` | Add a standalone image node |
| `dream-video add video ...` | Add a standalone video node |
| `dream-video set <id> --prompt ...` | Update prompt and mark node as pending |
| `dream-video run [--shot id]` | Generate eligible pending shots or target one shot |
| `dream-video status` | Inspect project and generation status |
| `dream-video serve --no-open` | Start the local browser review canvas |

Use `--provider` for images and `--video-provider` for video with `scene add`. Both default to Dreamina.

<details>
<summary>Optional exercise · Create a standalone clip from three existing frames</summary>

This reuses the sample frames and creates a video node without rendering it. Review and confirm the new ID separately.

```bash
npm run dream-video -- add video --from img-2 --refs img-3,img-4 --provider dreamina --duration 6 --prompt "Move smoothly from the first frame through the middle to the last over six seconds. Keep the character and lighting consistent."
```

</details>

## Dreamina Configuration

Default environment variables:

| Variable | Default | Description |
|---|---|---|
| `CANVAS_DREAMINA_BIN` | `dreamina` | Path to the Dreamina CLI binary |
| `CANVAS_DREAMINA_IMAGE_MODEL` | `5.0` | Image model for storyboards and keyframes |
| `CANVAS_DREAMINA_IMAGE_RESOLUTION` | `2k` | Image output resolution |
| `CANVAS_DREAMINA_MODEL` | `seedance2.5` | Video generation model |
| `CANVAS_DREAMINA_RESOLUTION` | `720p` | Video output resolution |
| `CANVAS_DREAMINA_POLL_SECONDS` | `900` | Maximum polling timeout in seconds |

Set project defaults in `.env.local` under the selected root. Existing environment variables take precedence, followed by `.env` and then `.env.local`.

```dotenv
CANVAS_DREAMINA_IMAGE_MODEL=5.0
CANVAS_DREAMINA_IMAGE_RESOLUTION=2k
CANVAS_DREAMINA_MODEL=seedance2.5
CANVAS_DREAMINA_RESOLUTION=720p
CANVAS_DREAMINA_POLL_SECONDS=900
```

Never commit credentials, tokens, `.env`, or `.env.local`.

## Project Files

```text
canvas/
├── project.json     # Prompts, scenes, dependencies, and status
└── assets/          # Generated images and videos
```

`canvas/` is git-ignored by default. Adjust ignore rules for your workflow if needed, but avoid publishing real-person reference photos or unlicensed media.

## Development & Verification

```bash
npm test
npm run typecheck
```

Tests do not invoke external models or consume Dreamina credits.

## Current Limitations

- Single scenes are currently limited to 6 or 10 seconds in the canvas.
- Seedance 2.5 outputs up to 720p in the current CLI.
- All reference keyframes must finish generating before video generation starts.
- Storyboards and video settings enforce human confirmation gates; batch runs will not cross unconfirmed gates.
- One video represents one continuous scene. Split sequences of three or more narrative panels across multiple shots.
- Multi-scene final cuts still require an external video editor for stitching, music, and subtitles.

## License & Acknowledgements

Built upon [AsadMoulviDev/reel-video](https://github.com/AsadMoulviDev/reel-video) under the MIT License. Original copyright notice and license terms are preserved in [LICENSE](LICENSE).

Dreamina, Seedance, Codex, and Grok are products or trademarks of their respective owners; this project is not officially affiliated with those platforms.
