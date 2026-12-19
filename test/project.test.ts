import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addImageShot,
  addScene,
  addVideoShot,
  confirmStoryboard,
  confirmVideo,
  isStoryboardConfirmed,
  isVideoConfirmed,
  migrateProject,
  needsRun,
  nextShotId,
  pendingShots,
  removeShot,
  setStoryboard,
  shotHash,
  updateShot,
} from "../src/project.ts";
import { emptyProject } from "../src/types.ts";

function withImage(prompt = "a goat on a hill") {
  return addImageShot(emptyProject("test"), { prompt });
}

test("image shots get readable sequential ids", () => {
  let { project } = withImage();
  ({ project } = addImageShot(project, { prompt: "second" }));
  assert.deepEqual(
    project.shots.map((shot) => shot.id),
    ["img-1", "img-2"],
  );
  assert.equal(project.shots[0]?.kind, "image");
  assert.equal(project.shots[0]?.provider, "dreamina");
});

test("ids skip over ones already taken", () => {
  const { project } = addImageShot(emptyProject(), { prompt: "x", id: "img-1" });
  assert.equal(nextShotId(project, "image"), "img-2");
});

test("a video must animate an image that exists", () => {
  const { project } = withImage();
  assert.throws(
    () => addVideoShot(project, { prompt: "push in", from: "nope" }),
    /Source shot not found/,
  );
});

test("a video cannot animate another video", () => {
  let { project } = withImage();
  ({ project } = addVideoShot(project, { prompt: "push in", from: "img-1" }));
  assert.throws(
    () => addVideoShot(project, { prompt: "again", from: "vid-1" }),
    /is a video shot/,
  );
});

test("removing an image that a video depends on is refused", () => {
  let { project } = withImage();
  ({ project } = addVideoShot(project, { prompt: "push in", from: "img-1" }));
  assert.throws(() => removeShot(project, "img-1"), /used by video vid-1/);
});

test("removing an unused shot works", () => {
  const { project } = withImage();
  assert.equal(removeShot(project, "img-1").shots.length, 0);
});

test("editing the prompt invalidates a ready asset", () => {
  let { project } = withImage();
  const original = shotHash(project, project.shots[0]!);
  project = updateShot(project, "img-1", {
    status: "ready",
    asset: "assets/img-1.jpg",
    hash: original,
  });
  assert.equal(needsRun(project, project.shots[0]!, false), false);

  project = updateShot(project, "img-1", { prompt: "a different goat" });
  assert.equal(
    needsRun(project, project.shots[0]!, false),
    true,
    "a changed prompt must force regeneration",
  );
});

test("re-rolling frame 1 invalidates the video that animates it", () => {
  let { project } = withImage();
  ({ project } = addVideoShot(project, { prompt: "push in", from: "img-1" }));

  project = updateShot(project, "img-1", { hash: "aaaaaaaaaaaaaaaa" });
  const before = shotHash(project, project.shots[1]!);

  project = updateShot(project, "img-1", { hash: "bbbbbbbbbbbbbbbb" });
  const after = shotHash(project, project.shots[1]!);

  assert.notEqual(before, after, "video hash must fold in its source image hash");
});

test("switching the video provider invalidates a ready asset", () => {
  let { project } = withImage();
  ({ project } = addVideoShot(project, {
    prompt: "push in",
    from: "img-1",
    provider: "dreamina",
  }));
  const video = project.shots[1]!;
  const before = shotHash(project, video);
  project = updateShot(project, video.id, { provider: "grok" });
  assert.notEqual(before, shotHash(project, project.shots[1]!));
});

test("older video shots migrate to Grok explicitly", () => {
  let { project } = withImage();
  ({ project } = addVideoShot(project, { prompt: "push in", from: "img-1" }));
  const raw = JSON.parse(JSON.stringify(project)) as Record<string, unknown> & {
    shots: Array<Record<string, unknown>>;
  };
  raw.version = 3;
  delete raw.shots[1]!.provider;
  const migrated = migrateProject(raw);
  assert.equal(migrated.version, 5);
  const video = migrated.shots[1];
  assert.ok(video && video.kind === "video");
  assert.equal(video.provider, "grok");
});

test("blocked shots are not retried automatically", () => {
  let { project } = withImage();
  project = updateShot(project, "img-1", { status: "blocked", message: "ZDR" });
  assert.equal(needsRun(project, project.shots[0]!, false), false);
  assert.equal(needsRun(project, project.shots[0]!, true), true, "--force overrides blocked");
});

test("images are ordered before the videos that need them", () => {
  let { project } = addImageShot(emptyProject(), { prompt: "a" });
  ({ project } = addVideoShot(project, { prompt: "v", from: "img-1" }));
  ({ project } = addImageShot(project, { prompt: "b" }));
  assert.deepEqual(
    pendingShots(project).map((shot) => shot.id),
    ["img-1", "img-2", "vid-1"],
  );
});

test("scene defaults to Dreamina for frames and video", () => {
  let { project, shot } = addImageShot(emptyProject("sb"), {
    prompt: "8-panel board",
    id: "img-1",
  });
  project = setStoryboard(project, shot.id);
  const added = addScene(project, { name: "Ride", panels: "1-4" });
  project = added.project;
  assert.equal(project.scenes.length, 1);
  assert.equal(added.scene.frames.first, "img-2");
  assert.equal(added.scene.frames.middle, "img-3");
  assert.equal(added.scene.frames.last, "img-4");
  assert.equal(added.scene.videoId, "vid-1");
  const video = project.shots.find((s) => s.id === "vid-1");
  assert.ok(video && video.kind === "video");
  assert.equal(video.provider, "dreamina");
  assert.equal(video.from, "img-2");
  assert.deepEqual(video.refs, ["img-3", "img-4"]);
  const first = project.shots.find((s) => s.id === "img-2");
  assert.ok(first && first.kind === "image");
  assert.equal(first.provider, "dreamina");
  assert.deepEqual(first.refs, ["img-1"]);
  assert.equal(first.frame, "first");
  assert.match(first.prompt, /图一是本项目的主故事板/);
  assert.match(first.prompt, /故事板分镜 1-4/);
  assert.match(first.prompt, /开场时刻/);
  const middle = project.shots.find((s) => s.id === "img-3");
  assert.ok(middle && middle.kind === "image");
  assert.match(middle.prompt, /推进到该场景的中段/);
  const last = project.shots.find((s) => s.id === "img-4");
  assert.ok(last && last.kind === "image");
  assert.match(last.prompt, /适合作为视频结束画面/);
  assert.match(video.prompt, /图一规定首帧的构图、人物和场景/);
  assert.match(video.prompt, /0–2 秒/);
  assert.match(video.prompt, /4–6 秒/);
  assert.match(video.prompt, /最后 0\.5 秒稳定停留/);
});

test("10-second scene uses a 10-second Seedance timeline", () => {
  let { project, shot } = addImageShot(emptyProject("sb"), {
    prompt: "storyboard",
    id: "img-1",
  });
  project = setStoryboard(project, shot.id);
  const added = addScene(project, { name: "Chase", duration: 10 });
  const video = added.project.shots.find((s) => s.id === added.scene.videoId);
  assert.ok(video && video.kind === "video");
  assert.match(video.prompt, /0–3 秒/);
  assert.match(video.prompt, /3–7 秒/);
  assert.match(video.prompt, /7–10 秒/);
  assert.match(video.prompt, /最后 1 秒稳定停留/);
});

test("scene prompt overrides remain verbatim", () => {
  let { project, shot } = addImageShot(emptyProject("sb"), {
    prompt: "storyboard",
    id: "img-1",
  });
  project = setStoryboard(project, shot.id);
  const added = addScene(project, {
    name: "Custom",
    firstPrompt: "custom first",
    videoPrompt: "custom video",
  });
  const first = added.project.shots.find((s) => s.id === added.scene.frames.first);
  const video = added.project.shots.find((s) => s.id === added.scene.videoId);
  assert.equal(first?.prompt, "custom first");
  assert.equal(video?.prompt, "custom video");
});

test("storyboard must be current and ready before confirmation", () => {
  let { project, shot } = addImageShot(emptyProject("review"), {
    prompt: "storyboard",
    role: "storyboard",
  });
  assert.throws(() => confirmStoryboard(project), /generated and current/);
  const hash = shotHash(project, shot);
  project = updateShot(project, shot.id, {
    status: "ready",
    asset: "assets/storyboard.png",
    hash,
  });
  project = confirmStoryboard(project);
  assert.equal(isStoryboardConfirmed(project), true);
  project = updateShot(project, shot.id, { prompt: "changed storyboard" });
  assert.equal(isStoryboardConfirmed(project), false);
});

test("video approval binds prompt, frames and runtime settings", () => {
  let { project, shot: source } = addImageShot(emptyProject("review"), {
    prompt: "first",
  });
  let sourceHash = shotHash(project, source);
  project = updateShot(project, source.id, {
    status: "ready",
    asset: "assets/first.png",
    hash: sourceHash,
  });
  ({ project } = addVideoShot(project, {
    prompt: "move naturally",
    from: source.id,
    duration: 10,
  }));
  const settings = {
    provider: "dreamina" as const,
    model: "seedance2.5",
    resolution: "720p",
    duration: 10 as const,
  };
  project = confirmVideo(project, "vid-1", settings);
  let video = project.shots.find((candidate) => candidate.id === "vid-1");
  assert.ok(video && video.kind === "video");
  assert.equal(isVideoConfirmed(project, video, settings), true);
  assert.equal(
    isVideoConfirmed(project, video, { ...settings, resolution: "1080p" }),
    false,
  );
  project = updateShot(project, source.id, { hash: "new-frame-hash" });
  video = project.shots.find((candidate) => candidate.id === "vid-1");
  assert.ok(video && video.kind === "video");
  assert.equal(isVideoConfirmed(project, video, settings), false);
});
