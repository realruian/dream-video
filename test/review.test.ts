import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  addImageShot, addScene, confirmStoryboard, confirmVideo, findShot,
  initProject, isVideoConfirmed, loadProject, shotHash, updateShot,
} from "../src/project.ts";
import { currentVideoSettings } from "../src/review.ts";
import { runProject } from "../src/runner.ts";
import { emptyProject, type Project, type Shot } from "../src/types.ts";
import { renderPage } from "../src/views.ts";

function ready(project: Project, id: string): Project {
  const shot = findShot(project, id)!;
  return updateShot(project, id, {
    status: "ready", asset: `assets/${id}.png`, hash: shotHash(project, shot),
  });
}

function scene(videoPrompt?: string) {
  const { project } = addImageShot(emptyProject(), { prompt: "board", role: "storyboard" });
  return addScene(confirmStoryboard(ready(project, "img-1")), { name: "Opening", videoPrompt });
}

test("retiming a scene updates only the untouched default timeline", () => {
  const { project } = scene();
  const original = findShot(project, "vid-1")!.prompt;
  const longer = updateShot(project, "vid-1", { duration: 10, prompt: original });
  assert.match(findShot(longer, "vid-1")!.prompt, /7–10 秒/);
  assert.equal(findShot(updateShot(longer, "vid-1", { duration: 6 }), "vid-1")!.prompt, original);
  const custom = updateShot(scene("my own prompt").project, "vid-1", { duration: 10 });
  assert.equal(findShot(custom, "vid-1")!.prompt, "my own prompt");
});

test("edits and same-prompt rerolls revoke approval, including via the board", () => {
  const draft = scene();
  const project = Object.values(draft.scene.frames).reduce(ready, draft.project);
  const video = findShot(project, "vid-1")!;
  assert.ok(video.kind === "video");
  const settings = currentVideoSettings(video);
  const approved = confirmVideo(project, video.id, settings);
  for (const id of ["img-1", ...Object.values(draft.scene.frames)]) {
    for (const change of [{ prompt: "revised" }, { status: "running" as const }]) {
      const edited = updateShot(approved, id, change);
      const current: Shot = findShot(edited, video.id)!;
      assert.ok(current.kind === "video");
      assert.equal(isVideoConfirmed(edited, current, settings), false);
      assert.throws(() => confirmVideo(edited, video.id, settings), /current/);
      const regenerated = ready(edited, id);
      assert.equal(findShot(regenerated, video.id)?.approval, undefined);
    }
  }
});

test("force cannot submit unreviewed shots", async () => {
  const project = updateShot(scene().project, "img-1", { prompt: "edit" });
  const root = await mkdtemp(join(tmpdir(), "dream-video-gates-"));
  const bin = process.env.CANVAS_DREAMINA_BIN;
  try {
    process.env.CANVAS_DREAMINA_BIN = join(root, "disabled");
    const { summary } = await runProject(project, {
      root, shotIds: ["img-2", "vid-1"], force: true,
    });
    assert.equal(summary.skipped, 2);
  } finally {
    if (bin === undefined) delete process.env.CANVAS_DREAMINA_BIN;
    else process.env.CANVAS_DREAMINA_BIN = bin;
    await rm(root, { recursive: true, force: true });
  }
});

test("the review page refreshes even before the first running status is saved", () => {
  const { project } = scene();
  assert.match(renderPage(project, ".", true), /http-equiv="refresh"/);
  assert.doesNotMatch(renderPage(project, "."), /http-equiv="refresh"/);
});

test("initializing a second time preserves the previous project", async () => {
  const root = await mkdtemp(join(tmpdir(), "dream-video-init-"));
  try {
    await initProject(root, "original");
    await assert.rejects(initProject(root, "other"), /already exists/);
    assert.equal((await loadProject(root)).name, "original");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
