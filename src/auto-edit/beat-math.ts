import type { BeatData, CaptionCue, CaptionWord, EditClip } from './schema';

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Cubic Bezier easing evaluator (Newton-Raphson) matching CSS cubic-bezier. */
export const bezier = (x1: number, y1: number, x2: number, y2: number) => (t: number): number => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  let u = t;
  for (let i = 0; i < 6; i++) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-6) break;
    u = clamp(u - x / dx, 0, 1);
  }
  return ((ay * u + by) * u + cy) * u;
};

export const EASE = {
  smooth: bezier(0.4, 0, 0.2, 1),
  expoOut: bezier(0.16, 1, 0.3, 1),
  whip: bezier(0.76, 0, 0.24, 1),
  snap: bezier(0.22, 1, 0.36, 1),
  backOut: bezier(0.34, 1.48, 0.64, 1),
  linear: (t: number) => clamp(t),
} as const;

/** Closed-form damped oscillation for recoil/impact settle (from shotcraft motion.ts). */
export const dampedSettle = (dtFrames: number, freq = 0.14, damping = 0.18): number =>
  dtFrames <= 0 ? 0 : Math.exp(-damping * dtFrames) * Math.cos(2 * Math.PI * freq * dtFrames);

/** Deterministic handheld camera drift using incommensurate sine frequencies. */
export const handheldDrift = (frame: number, ampPx = 8): { x: number; y: number; rotDeg: number } => ({
  x: ampPx * (Math.sin(frame * 0.19) * 0.65 + Math.sin(frame * 0.53 + 1.7) * 0.35),
  y: ampPx * (Math.sin(frame * 0.27 + 0.9) * 0.65 + Math.sin(frame * 0.67 + 3.1) * 0.35),
  rotDeg: (ampPx / 16) * (Math.sin(frame * 0.13 + 0.4) * 0.7 + Math.sin(frame * 0.37 + 2.2) * 0.3),
});

export interface TimelineSegment {
  index: number;
  clip: EditClip;
  from: number;
  to: number;
  duration: number;
  transitionInFrames: number;
  transitionOutFrames: number;
}

export interface TimelineLayout {
  segments: TimelineSegment[];
  totalDurationInFrames: number;
}

/**
 * Computes exact frame positions for clips with overlapping transition windows.
 * Transition duration is clamped to at most 45% of either adjacent clip so no
 * three clips ever overlap simultaneously.
 */
export function computeTimelineLayout(clips: readonly EditClip[]): TimelineLayout {
  if (clips.length === 0) {
    return { segments: [], totalDurationInFrames: 1 };
  }

  const transitions: number[] = clips.map((clip, i) => {
    if (i === 0) return 0;
    const tr = clip.transitionIn;
    if (!tr || tr.type === 'none' || tr.durationFrames <= 0) return 0;
    const prevDur = clips[i - 1].durationFrames;
    const maxAllowed = Math.floor(Math.min(prevDur, clip.durationFrames) * 0.45);
    return Math.max(0, Math.min(tr.durationFrames, maxAllowed));
  });

  const segments: TimelineSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const trIn = transitions[i];
    const trOut = i + 1 < clips.length ? transitions[i + 1] : 0;
    const from = i === 0 ? 0 : Math.max(0, cursor - trIn);
    const to = from + clip.durationFrames;
    segments.push({
      index: i,
      clip,
      from,
      to,
      duration: clip.durationFrames,
      transitionInFrames: trIn,
      transitionOutFrames: trOut,
    });
    cursor = to;
  }

  return {
    segments,
    totalDurationInFrames: Math.max(1, cursor),
  };
}

export interface BeatSample {
  beatIndex: number;
  timeSinceBeatSec: number;
  beatPhase: number;
  isDownbeat: boolean;
  timeSinceSlamSec: number;
  rmsEnergy: number;
}

/** Queries beat proximity, slam pulse, and RMS energy for a given playback time. */
export function sampleBeatAt(
  timeSec: number,
  beatData: BeatData | undefined,
  everyNBeats = 4,
): BeatSample {
  if (!beatData || beatData.T <= 0) {
    return {
      beatIndex: 0,
      timeSinceBeatSec: 99,
      beatPhase: 0,
      isDownbeat: false,
      timeSinceSlamSec: 99,
      rmsEnergy: 0.4,
    };
  }

  const rel = timeSec - beatData.t0;
  const beatIndex = rel >= 0 ? Math.floor(rel / beatData.T) : -1;
  const lastBeatSec = beatIndex >= 0 ? beatData.t0 + beatIndex * beatData.T : -99;
  const timeSinceBeatSec = beatIndex >= 0 ? Math.max(0, timeSec - lastBeatSec) : 99;
  const beatPhase = beatIndex >= 0 ? clamp(timeSinceBeatSec / beatData.T) : 0;
  const isDownbeat = beatIndex >= 0 && beatIndex % Math.max(1, everyNBeats) === 0;

  let timeSinceSlamSec = 99;
  for (const slam of beatData.topSlams) {
    const dt = timeSec - slam;
    if (dt >= 0 && dt < timeSinceSlamSec) {
      timeSinceSlamSec = dt;
    }
  }

  let rmsEnergy = 0.5;
  if (beatData.rms.length > 0) {
    // Binary search nearest RMS entry
    let lo = 0;
    let hi = beatData.rms.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (beatData.rms[mid].t < timeSec) lo = mid + 1;
      else hi = mid;
    }
    rmsEnergy = beatData.rms[lo]?.v ?? 0.5;
  }

  return {
    beatIndex: Math.max(0, beatIndex),
    timeSinceBeatSec,
    beatPhase,
    isDownbeat,
    timeSinceSlamSec,
    rmsEnergy,
  };
}

/**
 * Splits Chinese & English subtitle lines into timed word/phrase tokens for
 * karaoke-pop & kinetic-word styles when explicit word timings are absent.
 */
export function resolveCaptionWords(cue: CaptionCue): CaptionWord[] {
  if (cue.words && cue.words.length > 0) {
    return cue.words;
  }
  const text = cue.text.trim();
  if (!text) return [];

  // Tokenize: keep Latin/numeric runs intact; group CJK runs into readable 2-char chunks
  const rawTokens: string[] = [];
  const pattern = /([A-Za-z0-9][A-Za-z0-9._:/+-]*|[\u4e00-\u9fff]{1,2}|[^\sA-Za-z0-9\u4e00-\u9fff]+)/g;
  for (const match of text.matchAll(pattern)) {
    rawTokens.push(match[0]);
  }
  if (rawTokens.length === 0) {
    return [{ text, startSec: cue.startSec, endSec: cue.endSec }];
  }

  const totalDur = Math.max(0.05, cue.endSec - cue.startSec);
  const weights = rawTokens.map((tok) => Math.max(1, tok.replace(/[，。！？、,.!?·]/g, '').length * 0.9));
  const weightSum = weights.reduce((a, b) => a + b, 0);

  let acc = cue.startSec;
  return rawTokens.map((tok, i) => {
    const slice = (weights[i] / weightSum) * totalDur;
    const startSec = acc;
    const endSec = i === rawTokens.length - 1 ? cue.endSec : acc + slice;
    acc = endSec;
    return { text: tok, startSec, endSec };
  });
}
