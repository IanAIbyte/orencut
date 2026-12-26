import { z } from 'zod';

export const aspectRatioSchema = z.enum(['16:9', '9:16', '1:1']);
export type AspectRatio = z.infer<typeof aspectRatioSchema>;

export const presetNameSchema = z.enum([
  'cinematic',
  'tech-promo',
  'cyber-hype',
  'editorial-doc',
  'vlog-fresh',
]);
export type PresetName = z.infer<typeof presetNameSchema>;

export const transitionTypeSchema = z.enum([
  'none',
  'cross-dissolve',
  'whip-pan',
  'flash-cut',
  'glitch-displace',
  'light-leak',
  'iris-wipe',
  'blinds-slice',
  'zoom-punch',
  'ink-wipe',
  'barndoor-split',
]);
export type TransitionType = z.infer<typeof transitionTypeSchema>;

export const directionSchema = z.enum(['left', 'right', 'up', 'down']);
export type Direction = z.infer<typeof directionSchema>;

export const transitionConfigSchema = z.object({
  type: transitionTypeSchema.default('cross-dissolve'),
  durationFrames: z.number().int().min(0).max(45).default(14),
  direction: directionSchema.default('left'),
  intensity: z.number().min(0.2).max(2).default(1),
  accentColor: z.string().default('#a386fd'),
  slices: z.number().int().min(4).max(20).default(10),
  sfx: z.string().optional(),
});
export type TransitionConfig = z.infer<typeof transitionConfigSchema>;

export const cameraTypeSchema = z.enum([
  'static',
  'ken-burns',
  'push-in',
  'pull-out',
  'pan-glide',
  'handheld',
  'crash-zoom',
  'dutch-drift',
  'beat-breathe',
]);
export type CameraType = z.infer<typeof cameraTypeSchema>;

export const cameraConfigSchema = z.object({
  type: cameraTypeSchema.default('ken-burns'),
  intensity: z.number().min(0).max(2).default(1),
  focusX: z.number().min(0).max(1).default(0.5),
  focusY: z.number().min(0).max(1).default(0.5),
  direction: directionSchema.default('right'),
  rotationDeg: z.number().min(-12).max(12).default(0),
  overscan: z.number().min(1).max(1.35).default(1.08),
});
export type CameraConfig = z.infer<typeof cameraConfigSchema>;

export const colorGradePresetSchema = z.enum([
  'neutral',
  'cinematic-teal-orange',
  'film-kodak',
  'cyberpunk-neon',
  'noir-mono',
  'editorial-warm',
  'nordic-cool',
  'fuji-vibrant',
]);
export type ColorGradePreset = z.infer<typeof colorGradePresetSchema>;

export const colorGradeConfigSchema = z.object({
  preset: colorGradePresetSchema.default('neutral'),
  exposure: z.number().min(0.6).max(1.5).default(1),
  contrast: z.number().min(0.6).max(1.6).default(1),
  saturation: z.number().min(0).max(2).default(1),
  temperature: z.number().min(-1).max(1).default(0),
  tint: z.number().min(-1).max(1).default(0),
  fade: z.number().min(0).max(0.4).default(0),
  vignette: z.number().min(0).max(1).default(0.22),
  grain: z.number().min(0).max(1).default(0.1),
  letterbox: z.number().min(0).max(0.16).default(0),
  bloom: z.number().min(0).max(1).default(0),
});
export type ColorGradeConfig = z.infer<typeof colorGradeConfigSchema>;

export const captionStyleSchema = z.enum([
  'none',
  'karaoke-pop',
  'kinetic-word',
  'editorial-bar',
  'glass-pill',
  'typewriter-mono',
  'cinematic-sub',
]);
export type CaptionStyle = z.infer<typeof captionStyleSchema>;

export const captionWordSchema = z.object({
  text: z.string(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
});
export type CaptionWord = z.infer<typeof captionWordSchema>;

export const captionCueSchema = z.object({
  id: z.string(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  text: z.string(),
  kicker: z.string().optional(),
  highlightWords: z.array(z.string()).optional(),
  words: z.array(captionWordSchema).optional(),
});
export type CaptionCue = z.infer<typeof captionCueSchema>;

export const captionConfigSchema = z.object({
  style: captionStyleSchema.default('karaoke-pop'),
  position: z.enum(['bottom', 'center', 'top']).default('bottom'),
  fontSize: z.number().min(20).max(96).default(48),
  textColor: z.string().default('#f8f7fc'),
  accentColor: z.string().default('#ffb433'),
  highlightColor: z.string().default('#a386fd'),
  bgOpacity: z.number().min(0).max(1).default(0.72),
  safeMarginPx: z.number().min(24).max(260).default(76),
  cues: z.array(captionCueSchema).default([]),
});
export type CaptionConfig = z.infer<typeof captionConfigSchema>;

export const beatHitSchema = z.object({
  t: z.number().min(0),
  s: z.number().min(0),
  k: z.enum(['kick', 'snare', 'hihat']),
});

export const beatSectionSchema = z.object({
  label: z.string(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  energy: z.number().min(0).max(1),
});

export const beatDataSchema = z.object({
  source: z.string().optional(),
  bpm: z.number().min(40).max(240).default(120),
  t0: z.number().min(0).default(0),
  T: z.number().positive().default(0.5),
  duration: z.number().min(0).default(0),
  beats: z.array(z.number()).default([]),
  topSlams: z.array(z.number()).default([]),
  hits: z.array(beatHitSchema).default([]),
  rms: z.array(z.object({ t: z.number(), v: z.number() })).default([]),
  sections: z.array(beatSectionSchema).default([]),
});
export type BeatData = z.infer<typeof beatDataSchema>;

export const beatSyncConfigSchema = z.object({
  enabled: z.boolean().default(true),
  mode: z.enum(['none', 'subtle', 'punch', 'club']).default('subtle'),
  pulseStrength: z.number().min(0).max(2).default(0.8),
  everyNBeats: z.number().int().min(1).max(16).default(4),
  chromaticHit: z.boolean().default(false),
  flashAccent: z.boolean().default(true),
  showBeatHud: z.boolean().default(false),
  accentColor: z.string().default('#a386fd'),
  audioOffsetFrames: z.number().min(-6).max(6).default(1.28),
});
export type BeatSyncConfig = z.infer<typeof beatSyncConfigSchema>;

export const titleCardThemeSchema = z.enum([
  'dark-gold',
  'ink-paper',
  'midnight-neon',
  'gradient-violet',
  'minimal-light',
]);
export type TitleCardTheme = z.infer<typeof titleCardThemeSchema>;

export const titleCardSchema = z.object({
  kicker: z.string().optional(),
  title: z.string(),
  subtitle: z.string().optional(),
  badge: z.string().optional(),
  metric: z.string().optional(),
  metricLabel: z.string().optional(),
  theme: titleCardThemeSchema.default('dark-gold'),
  layout: z.enum(['center', 'editorial-left', 'split-metric']).default('center'),
  accentColor: z.string().optional(),
});
export type TitleCardProps = z.infer<typeof titleCardSchema>;

export const pipClipSchema = z.object({
  src: z.string(),
  label: z.string().optional(),
  corner: z.enum(['bottom-right', 'top-right', 'bottom-left']).default('bottom-right'),
  widthPct: z.number().min(16).max(42).default(26),
});
export type PipClip = z.infer<typeof pipClipSchema>;

export const clipSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  type: z.enum(['video', 'image', 'title-card', 'orencut']),
  durationFrames: z.number().int().min(15).max(1800),
  src: z.string().optional(),
  trimStartSec: z.number().min(0).default(0),
  playbackRate: z.number().min(0.25).max(4).default(1),
  volume: z.number().min(0).max(2).default(0),
  muted: z.boolean().default(true),
  objectFit: z.enum(['cover', 'contain']).default('cover'),
  titleCard: titleCardSchema.optional(),
  orencut: z
    .object({
      componentId: z.string(),
      props: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
  camera: cameraConfigSchema.optional(),
  colorGrade: colorGradeConfigSchema.partial().optional(),
  transitionIn: transitionConfigSchema.optional(),
  overlayBadge: z
    .object({
      text: z.string(),
      corner: z.enum(['top-left', 'top-right']).default('top-left'),
    })
    .optional(),
  pipClip: pipClipSchema.optional(),
});
export type EditClip = z.infer<typeof clipSchema>;

export const sfxCueSchema = z.object({
  fromFrame: z.number().int().min(0),
  src: z.string(),
  volume: z.number().min(0).max(1.5).default(0.45),
  durationFrames: z.number().int().min(4).max(300).optional(),
  label: z.string().optional(),
});
export type SfxCue = z.infer<typeof sfxCueSchema>;

export const audioConfigSchema = z.object({
  bgmSrc: z.string().optional(),
  bgmVolume: z.number().min(0).max(1.5).default(0.36),
  bgmStartSec: z.number().min(0).default(0),
  fadeInSec: z.number().min(0).max(5).default(0.6),
  fadeOutSec: z.number().min(0).max(8).default(1.4),
  voiceoverSrc: z.string().optional(),
  voiceoverVolume: z.number().min(0).max(2).default(1),
  duckingFactor: z.number().min(0.1).max(1).default(0.38),
  sfxEnabled: z.boolean().default(true),
  sfxVolume: z.number().min(0).max(1.5).default(0.55),
  sfxCues: z.array(sfxCueSchema).default([]),
});
export type AudioConfig = z.infer<typeof audioConfigSchema>;

export const brandingConfigSchema = z.object({
  watermark: z.string().optional(),
  showProgressBar: z.boolean().default(true),
  accentColor: z.string().default('#a386fd'),
});
export type BrandingConfig = z.infer<typeof brandingConfigSchema>;

export const autoEditPlanSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  title: z.string().default('OrenCut AutoEdit Film'),
  preset: presetNameSchema.default('tech-promo'),
  width: z.number().int().min(320).max(3840).default(1920),
  height: z.number().int().min(320).max(3840).default(1080),
  fps: z.number().int().min(24).max(60).default(30),
  clips: z.array(clipSchema).min(1),
  colorGrade: colorGradeConfigSchema.default(() => colorGradeConfigSchema.parse({})),
  captions: captionConfigSchema.default(() => captionConfigSchema.parse({})),
  beatSync: beatSyncConfigSchema.default(() => beatSyncConfigSchema.parse({})),
  beatData: beatDataSchema.optional(),
  audio: audioConfigSchema.default(() => audioConfigSchema.parse({})),
  branding: brandingConfigSchema.default(() => brandingConfigSchema.parse({})),
});
export type AutoEditPlan = z.infer<typeof autoEditPlanSchema>;

export const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
};
