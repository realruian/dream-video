import {
  dreaminaVideoModel,
  dreaminaVideoResolution,
} from "./dreamina.ts";
import type { Scene, VideoGenerationSettings, VideoShot } from "./types.ts";

export function currentVideoSettings(shot: VideoShot): VideoGenerationSettings {
  return {
    provider: shot.provider,
    model: shot.provider === "dreamina" ? dreaminaVideoModel() : "Grok video",
    resolution:
      shot.provider === "dreamina" ? dreaminaVideoResolution() : "provider default",
    duration: shot.duration,
  };
}

function panelCount(raw: string | undefined): number | null {
  if (!raw) return null;
  const range = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(raw);
  if (range) return Math.abs(Number(range[2]) - Number(range[1])) + 1;
  const values = raw.split(",").map((value) => value.trim()).filter(Boolean);
  return values.length || null;
}

export function durationRecommendation(scene?: Scene): {
  duration: 6 | 10;
  note: string;
} {
  const count = panelCount(scene?.panels);
  if (count && count >= 3) {
    return {
      duration: 10,
      note: `${count} 个故事板分镜不应压进一个短镜头；建议拆成多个场景，每个视频承载 1–2 个分镜。若暂不拆分，至少选择 10 秒。`,
    };
  }
  if (count === 2) {
    return { duration: 10, note: "两个叙事分镜建议使用 10 秒，让动作和对白有自然停顿。" };
  }
  return { duration: 6, note: "单一动作或单个叙事分镜建议使用 6 秒。" };
}
