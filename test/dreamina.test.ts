import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildDreaminaImageArgs,
  dreaminaImageModel,
  dreaminaImageResolution,
  extractDreaminaSubmitId,
  findNewestImage,
  findNewestVideo,
} from "../src/dreamina.ts";

test("uses text2image without refs and image2image with repeated refs", () => {
  const textArgs = buildDreaminaImageArgs({
    prompt: "storyboard",
    aspect: "9:16",
    cwd: "/tmp",
  });
  assert.equal(textArgs[0], "text2image");
  assert.equal(textArgs.includes("--images"), false);
  assert.equal(textArgs[textArgs.indexOf("--model_version") + 1], dreaminaImageModel());
  assert.equal(
    textArgs[textArgs.indexOf("--resolution_type") + 1],
    dreaminaImageResolution(),
  );

  const refArgs = buildDreaminaImageArgs({
    prompt: "keyframe",
    imagePaths: ["first.jpg", "style.jpg"],
    aspect: "16:9",
    cwd: "/tmp",
  });
  assert.equal(refArgs[0], "image2image");
  assert.deepEqual(
    refArgs.filter((arg) => arg === "--images"),
    ["--images", "--images"],
  );
});

test("extracts Dreamina submit_id from JSON or plain output", () => {
  assert.equal(
    extractDreaminaSubmitId('{"submit_id":"task-123","gen_status":"processing"}'),
    "task-123",
  );
  assert.equal(extractDreaminaSubmitId("submit_id=abc_456 task_status=success"), "abc_456");
  assert.equal(extractDreaminaSubmitId("no task id here"), null);
});

test("finds the newest downloaded video recursively", async () => {
  const root = await mkdtemp(join(tmpdir(), "dreamina-test-"));
  try {
    await writeFile(join(root, "old.mp4"), "old");
    const nested = join(root, "result");
    await mkdir(nested);
    await new Promise((resolve) => setTimeout(resolve, 10));
    const newest = join(nested, "video.webm");
    await writeFile(newest, "new");
    await writeFile(join(nested, "ignore.jpg"), "image");
    assert.equal(await findNewestVideo(root), newest);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("finds the newest downloaded image recursively", async () => {
  const root = await mkdtemp(join(tmpdir(), "dreamina-image-test-"));
  try {
    await writeFile(join(root, "old.jpg"), "old");
    const nested = join(root, "result");
    await mkdir(nested);
    await new Promise((resolve) => setTimeout(resolve, 10));
    const newest = join(nested, "image.webp");
    await writeFile(newest, "new");
    await writeFile(join(nested, "ignore.mp4"), "video");
    assert.equal(await findNewestImage(root), newest);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
