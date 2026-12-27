/**
 * Pure ESM Edit-Plan planner for OrenCut AutoEdit:
 *   - Parses SRT subtitles
 *   - Computes beat-snapped timeline durations & overlapping transitions
 *   - Assigns preset-driven camera rigs, transitions, color grades, captions, and SFX cues
 *   - Exports an OpenFilm 0.5.2 compatible film.html project
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const ASPECT_DIMS = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
};

export const PRESET_CONFIGS = {
  cinematic: {
    defaultBgm: 'auto-edit/audio/bgm/g-eazy-nba-type.mp3',
    targetClipBeats: 8,
    titleTheme: 'dark-gold',
    accentColor: '#e6b85c',
    colorGrade: {
      preset: 'cinematic-teal-orange',
      exposure: 0.98,
      contrast: 1.08,
      saturation: 1.04,
      temperature: 0.14,
      tint: -0.04,
      fade: 0.06,
      vignette: 0.36,
      grain: 0.18,
      letterbox: 0.085,
      bloom: 0.16,
    },
    captionStyle: 'cinematic-sub',
    captionFontSize: 44,
    beatSync: {
      enabled: true,
      mode: 'subtle',
      pulseStrength: 0.45,
      everyNBeats: 8,
      chromaticHit: false,
      flashAccent: false,
      showBeatHud: false,
      accentColor: '#e6b85c',
      audioOffsetFrames: 1.28,
    },
    cameraCycle: [
      { type: 'ken-burns', intensity: 0.85, focusX: 0.5, focusY: 0.48, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'push-in', intensity: 0.75, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'pan-glide', intensity: 0.7, focusX: 0.5, focusY: 0.5, direction: 'left', rotationDeg: 0, overscan: 1.1 },
      { type: 'pull-out', intensity: 0.75, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.1 },
    ],
    transitionCycle: [
      { type: 'light-leak', durationFrames: 18, direction: 'right', intensity: 1, accentColor: '#f5b041', slices: 10 },
      { type: 'cross-dissolve', durationFrames: 16, direction: 'left', intensity: 1, accentColor: '#e6b85c', slices: 10 },
      { type: 'iris-wipe', durationFrames: 16, direction: 'left', intensity: 0.9, accentColor: '#e6b85c', slices: 10 },
      { type: 'barndoor-split', durationFrames: 16, direction: 'left', intensity: 1, accentColor: '#e6b85c', slices: 10 },
    ],
    defaultTransitionSfx: 'auto-edit/audio/sfx/transition-soft.mp3',
    slamSfx: 'auto-edit/audio/sfx/impact-cine.mp3',
  },
  'tech-promo': {
    defaultBgm: 'auto-edit/audio/bgm/cat-walk.mp3',
    targetClipBeats: 8,
    titleTheme: 'gradient-violet',
    accentColor: '#9b7bf7',
    colorGrade: {
      preset: 'fuji-vibrant',
      exposure: 1.02,
      contrast: 1.06,
      saturation: 1.08,
      temperature: -0.04,
      tint: 0.02,
      fade: 0.02,
      vignette: 0.2,
      grain: 0.08,
      letterbox: 0,
      bloom: 0.1,
    },
    captionStyle: 'karaoke-pop',
    captionFontSize: 48,
    beatSync: {
      enabled: true,
      mode: 'punch',
      pulseStrength: 0.85,
      everyNBeats: 4,
      chromaticHit: false,
      flashAccent: true,
      showBeatHud: true,
      accentColor: '#9b7bf7',
      audioOffsetFrames: 1.28,
    },
    cameraCycle: [
      { type: 'push-in', intensity: 0.9, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'beat-breathe', intensity: 0.85, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'pan-glide', intensity: 0.85, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.1 },
      { type: 'crash-zoom', intensity: 0.8, focusX: 0.5, focusY: 0.45, direction: 'right', rotationDeg: 0, overscan: 1.12 },
    ],
    transitionCycle: [
      { type: 'whip-pan', durationFrames: 12, direction: 'left', intensity: 1.1, accentColor: '#9b7bf7', slices: 10 },
      { type: 'blinds-slice', durationFrames: 16, direction: 'right', intensity: 1, accentColor: '#9b7bf7', slices: 10 },
      { type: 'ink-wipe', durationFrames: 18, direction: 'left', intensity: 1, accentColor: '#7c5dfa', slices: 10 },
      { type: 'zoom-punch', durationFrames: 12, direction: 'left', intensity: 1.1, accentColor: '#a386fd', slices: 10 },
    ],
    defaultTransitionSfx: 'auto-edit/audio/sfx/whoosh-fast.mp3',
    slamSfx: 'auto-edit/audio/sfx/impact-cine.mp3',
  },
  'cyber-hype': {
    defaultBgm: 'auto-edit/audio/bgm/house-vibez.mp3',
    targetClipBeats: 4,
    titleTheme: 'midnight-neon',
    accentColor: '#22d3ee',
    colorGrade: {
      preset: 'cyberpunk-neon',
      exposure: 1.02,
      contrast: 1.16,
      saturation: 1.24,
      temperature: -0.18,
      tint: 0.14,
      fade: 0.03,
      vignette: 0.34,
      grain: 0.15,
      letterbox: 0,
      bloom: 0.24,
    },
    captionStyle: 'kinetic-word',
    captionFontSize: 60,
    beatSync: {
      enabled: true,
      mode: 'club',
      pulseStrength: 1.2,
      everyNBeats: 4,
      chromaticHit: true,
      flashAccent: true,
      showBeatHud: true,
      accentColor: '#22d3ee',
      audioOffsetFrames: 1.28,
    },
    cameraCycle: [
      { type: 'crash-zoom', intensity: 1.15, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.15 },
      { type: 'dutch-drift', intensity: 0.95, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 3.2, overscan: 1.16 },
      { type: 'handheld', intensity: 1.05, focusX: 0.5, focusY: 0.5, direction: 'left', rotationDeg: 0, overscan: 1.12 },
      { type: 'beat-breathe', intensity: 1.15, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.1 },
    ],
    transitionCycle: [
      { type: 'glitch-displace', durationFrames: 10, direction: 'left', intensity: 1.3, accentColor: '#22d3ee', slices: 12 },
      { type: 'flash-cut', durationFrames: 8, direction: 'left', intensity: 1.1, accentColor: '#f472b6', slices: 10 },
      { type: 'zoom-punch', durationFrames: 10, direction: 'right', intensity: 1.3, accentColor: '#22d3ee', slices: 10 },
      { type: 'whip-pan', durationFrames: 10, direction: 'up', intensity: 1.2, accentColor: '#f472b6', slices: 10 },
    ],
    defaultTransitionSfx: 'auto-edit/audio/sfx/transition-snap.mp3',
    slamSfx: 'auto-edit/audio/sfx/impact-cine.mp3',
  },
  'editorial-doc': {
    defaultBgm: 'auto-edit/audio/bgm/tonight-hiphop.mp3',
    targetClipBeats: 8,
    titleTheme: 'ink-paper',
    accentColor: '#c25934',
    colorGrade: {
      preset: 'editorial-warm',
      exposure: 1.0,
      contrast: 1.04,
      saturation: 0.92,
      temperature: 0.16,
      tint: 0.02,
      fade: 0.08,
      vignette: 0.24,
      grain: 0.22,
      letterbox: 0,
      bloom: 0.06,
    },
    captionStyle: 'editorial-bar',
    captionFontSize: 42,
    beatSync: {
      enabled: true,
      mode: 'subtle',
      pulseStrength: 0.35,
      everyNBeats: 8,
      chromaticHit: false,
      flashAccent: false,
      showBeatHud: false,
      accentColor: '#c25934',
      audioOffsetFrames: 1.28,
    },
    cameraCycle: [
      { type: 'ken-burns', intensity: 0.65, focusX: 0.48, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.06 },
      { type: 'pull-out', intensity: 0.6, focusX: 0.5, focusY: 0.5, direction: 'left', rotationDeg: 0, overscan: 1.08 },
      { type: 'pan-glide', intensity: 0.6, focusX: 0.5, focusY: 0.5, direction: 'left', rotationDeg: 0, overscan: 1.08 },
      { type: 'static', intensity: 0, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.02 },
    ],
    transitionCycle: [
      { type: 'barndoor-split', durationFrames: 16, direction: 'left', intensity: 1, accentColor: '#c25934', slices: 10 },
      { type: 'ink-wipe', durationFrames: 18, direction: 'right', intensity: 0.9, accentColor: '#231f1b', slices: 10 },
      { type: 'cross-dissolve', durationFrames: 16, direction: 'left', intensity: 1, accentColor: '#c25934', slices: 10 },
      { type: 'blinds-slice', durationFrames: 16, direction: 'left', intensity: 0.9, accentColor: '#c25934', slices: 8 },
    ],
    defaultTransitionSfx: 'auto-edit/audio/sfx/swoosh-quick.mp3',
    slamSfx: 'auto-edit/audio/sfx/click-camera.mp3',
  },
  'vlog-fresh': {
    defaultBgm: 'auto-edit/audio/bgm/cat-walk.mp3',
    targetClipBeats: 6,
    titleTheme: 'minimal-light',
    accentColor: '#2563eb',
    colorGrade: {
      preset: 'fuji-vibrant',
      exposure: 1.04,
      contrast: 1.04,
      saturation: 1.12,
      temperature: 0.08,
      tint: -0.02,
      fade: 0.03,
      vignette: 0.14,
      grain: 0.06,
      letterbox: 0,
      bloom: 0.12,
    },
    captionStyle: 'glass-pill',
    captionFontSize: 44,
    beatSync: {
      enabled: true,
      mode: 'subtle',
      pulseStrength: 0.65,
      everyNBeats: 4,
      chromaticHit: false,
      flashAccent: false,
      showBeatHud: false,
      accentColor: '#2563eb',
      audioOffsetFrames: 1.28,
    },
    cameraCycle: [
      { type: 'handheld', intensity: 0.55, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'push-in', intensity: 0.7, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.08 },
      { type: 'ken-burns', intensity: 0.75, focusX: 0.52, focusY: 0.48, direction: 'left', rotationDeg: 0, overscan: 1.08 },
      { type: 'beat-breathe', intensity: 0.65, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.06 },
    ],
    transitionCycle: [
      { type: 'iris-wipe', durationFrames: 14, direction: 'right', intensity: 1, accentColor: '#2563eb', slices: 10 },
      { type: 'whip-pan', durationFrames: 11, direction: 'right', intensity: 0.95, accentColor: '#2563eb', slices: 10 },
      { type: 'light-leak', durationFrames: 14, direction: 'left', intensity: 0.85, accentColor: '#fbbf24', slices: 10 },
      { type: 'flash-cut', durationFrames: 8, direction: 'left', intensity: 0.8, accentColor: '#ffffff', slices: 10 },
    ],
    defaultTransitionSfx: 'auto-edit/audio/sfx/swoosh-quick.mp3',
    slamSfx: 'auto-edit/audio/sfx/click-camera.mp3',
  },
};

/** Parse standard SRT subtitle content into CaptionCue[]. */
export function parseSrt(srtText) {
  const blocks = srtText
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n\s*\n/);
  const toSec = (tc) => {
    const m = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/.exec(tc.trim());
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  const cues = [];
  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n').map((l) => l.trim()).filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [rawStart, rawEnd] = lines[timeIdx].split('-->');
    const text = lines.slice(timeIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    const startSec = toSec(rawStart);
    const endSec = toSec(rawEnd);
    if (text && endSec > startSec) {
      cues.push({
        id: `srt-${cues.length + 1}`,
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
        text,
      });
    }
  }
  return cues;
}

/** Synthesize a clean uniform beatData object when no BGM is supplied. */
export function synthesizeBeatData(bpm = 120, durationSec = 30) {
  const T = 60 / bpm;
  const count = Math.ceil(durationSec / T);
  const beats = Array.from({ length: count }, (_, i) => Number((i * T).toFixed(4)));
  const topSlams = beats.filter((_, i) => i > 0 && i % 16 === 0);
  const rms = Array.from({ length: Math.ceil(durationSec * 4) }, (_, i) => ({
    t: Number((i * 0.25).toFixed(2)),
    v: Number((0.45 + 0.35 * Math.abs(Math.sin(i * 0.32))).toFixed(3)),
  }));
  return {
    bpm,
    t0: 0,
    T: Number(T.toFixed(5)),
    duration: durationSec,
    beats,
    topSlams,
    hits: [],
    rms,
    sections: [
      { label: 'intro', startSec: 0, endSec: Number((durationSec * 0.18).toFixed(2)), energy: 0.45 },
      { label: 'build', startSec: Number((durationSec * 0.18).toFixed(2)), endSec: Number((durationSec * 0.55).toFixed(2)), energy: 0.7 },
      { label: 'drop', startSec: Number((durationSec * 0.55).toFixed(2)), endSec: Number((durationSec * 0.85).toFixed(2)), energy: 0.92 },
      { label: 'outro', startSec: Number((durationSec * 0.85).toFixed(2)), endSec: durationSec, energy: 0.5 },
    ],
  };
}

/** Compute overlapping segment start/end frames matching src/auto-edit/beat-math.ts. */
export function computePlanLayout(clips) {
  const transitions = clips.map((clip, i) => {
    if (i === 0) return 0;
    const tr = clip.transitionIn;
    if (!tr || tr.type === 'none' || tr.durationFrames <= 0) return 0;
    const maxAllowed = Math.floor(Math.min(clips[i - 1].durationFrames, clip.durationFrames) * 0.45);
    return Math.max(0, Math.min(tr.durationFrames, maxAllowed));
  });
  let cursor = 0;
  const segments = [];
  for (let i = 0; i < clips.length; i++) {
    const trIn = transitions[i];
    const from = i === 0 ? 0 : Math.max(0, cursor - trIn);
    const to = from + clips[i].durationFrames;
    segments.push({ index: i, clip: clips[i], from, to, transitionInFrames: trIn });
    cursor = to;
  }
  return { segments, totalDurationInFrames: Math.max(1, cursor) };
}

/**
 * Assemble a complete, beat-locked AutoEditPlan from probed media items,
 * optional OrenCut component IDs, captions, beatData, and style preset.
 */
export function buildAutoEditPlan({
  title = 'OrenCut AutoEdit',
  subtitle = '全自动节拍剪辑 · 参数化特效工作流',
  outroTitle = '制作完成 · OrenCut Studio',
  outroSubtitle = '从原始素材到高质感成片，一条命令自动交付',
  presetName = 'tech-promo',
  aspect = '16:9',
  fps = 30,
  mediaItems = [],
  orencutComponents = [],
  pipClips = [],
  beatData,
  bgmSrc,
  voiceoverSrc,
  captionCues = [],
  captionStyleOverride,
  colorGradeOverride,
  transitionOverride,
  cameraOverride,
  includeTitleCards = true,
  sfxEnabled = true,
  watermark = 'ORENCUT STUDIO',
  targetDurationSec,
}) {
  const preset = PRESET_CONFIGS[presetName] ?? PRESET_CONFIGS['tech-promo'];
  const dims = ASPECT_DIMS[aspect] ?? ASPECT_DIMS['16:9'];
  const beats = beatData ?? synthesizeBeatData(120, targetDurationSec ?? 24);
  const beatFrames = Math.max(8, Math.round(beats.T * fps));

  const snapToBeats = (sec, minBeats = 4, maxBeats = 12) => {
    const rawBeats = Math.round(sec / Math.max(0.2, beats.T));
    const clamped = Math.max(minBeats, Math.min(maxBeats, rawBeats));
    return Math.max(36, Math.round(clamped * beats.T * fps));
  };

  // Interleave media assets with live OrenCut Remotion components for strong rhythm variety
  const bodyItems = [];
  const maxLen = Math.max(mediaItems.length, orencutComponents.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < mediaItems.length) bodyItems.push({ kind: 'media', item: mediaItems[i] });
    if (i < orencutComponents.length) bodyItems.push({ kind: 'orencut', item: orencutComponents[i] });
  }

  const clips = [];
  const nextTransition = (idx) => {
    const base = preset.transitionCycle[idx % preset.transitionCycle.length];
    return transitionOverride ? { ...base, type: transitionOverride } : { ...base };
  };
  const nextCamera = (idx, isOrenCut = false) => {
    if (cameraOverride) {
      return {
        type: cameraOverride,
        intensity: isOrenCut ? 0.55 : 0.9,
        focusX: 0.5,
        focusY: 0.5,
        direction: idx % 2 === 0 ? 'right' : 'left',
        rotationDeg: 0,
        overscan: isOrenCut ? 1.05 : 1.09,
      };
    }
    const base = preset.cameraCycle[idx % preset.cameraCycle.length];
    return isOrenCut ? { ...base, intensity: Math.min(0.65, base.intensity), overscan: 1.04 } : { ...base };
  };

  // 1. Opening brand / hook title card (hold >= 1s per promo-energy-arc R1)
  if (includeTitleCards) {
    clips.push({
      id: 'shot-00-intro',
      label: title,
      type: 'title-card',
      durationFrames: snapToBeats(Math.max(2.6, preset.targetClipBeats * beats.T * 0.72), 4, 8),
      titleCard: {
        kicker: `ORENCUT · ${presetName.toUpperCase()}`,
        title,
        subtitle,
        badge: `${Math.round(beats.bpm)} BPM`,
        theme: preset.titleTheme,
        layout: 'center',
        accentColor: preset.accentColor,
      },
      camera: { type: 'push-in', intensity: 0.45, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.04 },
    });
  }

  // 2. Body shots (media clips + live OrenCut components + optional PiP accents)
  bodyItems.forEach((entry, i) => {
    const tr = clips.length > 0 ? nextTransition(i) : undefined;
    if (entry.kind === 'media') {
      const m = entry.item;
      const defaultSec = preset.targetClipBeats * beats.T;
      const usableSec = m.type === 'video' && m.durationSec > 0 ? Math.min(m.durationSec, Math.max(2.2, defaultSec)) : defaultSec;
      const durFrames = snapToBeats(usableSec, 4, 10);
      const pip = pipClips.length > 0 && i % 2 === 0 ? pipClips[(i / 2) % pipClips.length] : undefined;
      clips.push({
        id: `shot-${String(clips.length).padStart(2, '0')}-${m.id}`,
        label: m.label || m.id,
        type: m.type,
        src: m.publicSrc,
        durationFrames: durFrames,
        trimStartSec: m.trimStartSec ?? 0,
        playbackRate: 1,
        muted: m.muted ?? true,
        volume: m.muted === false ? 0.85 : 0,
        objectFit: m.objectFit ?? 'cover',
        camera: nextCamera(i, false),
        transitionIn: tr,
        overlayBadge: m.badge ? { text: m.badge, corner: 'top-left' } : undefined,
        pipClip: pip,
      });
    } else {
      const oc = entry.item;
      const durFrames = snapToBeats(oc.durationSec ?? preset.targetClipBeats * beats.T, 5, 10);
      clips.push({
        id: `shot-${String(clips.length).padStart(2, '0')}-oc-${oc.componentId}`,
        label: oc.label || `OrenCut #${oc.componentId}`,
        type: 'orencut',
        durationFrames: durFrames,
        objectFit: oc.objectFit ?? 'cover',
        orencut: {
          componentId: String(oc.componentId).padStart(2, '0'),
          props: oc.props ?? {},
        },
        camera: nextCamera(i, true),
        transitionIn: tr,
        overlayBadge: oc.badge ? { text: oc.badge, corner: 'top-left' } : undefined,
      });
    }
  });

  // 3. Outro sign-off card (hold >= 1s)
  if (includeTitleCards) {
    clips.push({
      id: `shot-${String(clips.length).padStart(2, '0')}-outro`,
      label: outroTitle,
      type: 'title-card',
      durationFrames: snapToBeats(3.0, 5, 8),
      titleCard: {
        kicker: 'AUTO-EDIT COMPLETE',
        title: outroTitle,
        subtitle: outroSubtitle,
        metric: `${clips.length + 1}`,
        metricLabel: 'SHOTS ASSEMBLED',
        badge: 'ORENCUT',
        theme: preset.titleTheme === 'ink-paper' ? 'ink-paper' : 'dark-gold',
        layout: 'split-metric',
        accentColor: preset.accentColor,
      },
      transitionIn: {
        type: 'light-leak',
        durationFrames: 16,
        direction: 'right',
        intensity: 1,
        accentColor: preset.accentColor,
        slices: 10,
      },
      camera: { type: 'pull-out', intensity: 0.4, focusX: 0.5, focusY: 0.5, direction: 'right', rotationDeg: 0, overscan: 1.04 },
    });
  }

  // Scale clip durations proportionally if targetDurationSec was explicitly requested
  if (targetDurationSec && targetDurationSec > 4 && clips.length > 0) {
    const layout = computePlanLayout(clips);
    const currentSec = layout.totalDurationInFrames / fps;
    const ratio = targetDurationSec / Math.max(1, currentSec);
    if (Math.abs(ratio - 1) > 0.08) {
      for (const clip of clips) {
        clip.durationFrames = Math.max(36, Math.min(360, Math.round(clip.durationFrames * ratio)));
      }
    }
  }

  const finalLayout = computePlanLayout(clips);
  const totalSec = finalLayout.totalDurationInFrames / fps;

  // Build auto-synced SFX cue sheet aligned to cut points (with AAC priming compensation)
  const sfxCues = [];
  if (sfxEnabled) {
    const offset = Math.round(preset.beatSync.audioOffsetFrames ?? 1.28);
    const sfxByTransition = {
      'whip-pan': 'auto-edit/audio/sfx/whoosh-fast.mp3',
      'zoom-punch': 'auto-edit/audio/sfx/impact-cine.mp3',
      'glitch-displace': 'auto-edit/audio/sfx/transition-snap.mp3',
      'flash-cut': 'auto-edit/audio/sfx/click-camera.mp3',
      'light-leak': 'auto-edit/audio/sfx/transition-soft.mp3',
      'blinds-slice': 'auto-edit/audio/sfx/swoosh-quick.mp3',
      'ink-wipe': 'auto-edit/audio/sfx/transition-soft.mp3',
      'iris-wipe': 'auto-edit/audio/sfx/swoosh-quick.mp3',
      'barndoor-split': 'auto-edit/audio/sfx/transition-snap.mp3',
      'cross-dissolve': 'auto-edit/audio/sfx/transition-soft.mp3',
    };
    for (let i = 1; i < finalLayout.segments.length; i++) {
      const seg = finalLayout.segments[i];
      const tr = seg.clip.transitionIn;
      if (!tr || tr.type === 'none' || tr.sfx === 'none') continue;
      const src = tr.sfx && tr.sfx !== 'auto' ? tr.sfx : sfxByTransition[tr.type] ?? preset.defaultTransitionSfx;
      const cueFrame = Math.max(0, seg.from + Math.floor(seg.transitionInFrames * 0.25) - offset);
      // Taper volume slightly on dense cuts to avoid machine-gun harshness
      const vol = i === finalLayout.segments.length - 1 ? 0.58 : 0.42 + (i % 2) * 0.08;
      sfxCues.push({
        fromFrame: cueFrame,
        src,
        volume: Number(vol.toFixed(2)),
        durationFrames: Math.min(48, Math.max(20, beatFrames * 2)),
        label: `transition-${tr.type}`,
      });
    }
  }

  // Auto-generate timed captions from clip labels if no explicit SRT/cues provided
  let resolvedCues = captionCues;
  if (resolvedCues.length === 0) {
    resolvedCues = finalLayout.segments
      .filter((s) => s.clip.type !== 'title-card' && s.clip.label)
      .map((s, idx) => ({
        id: `auto-cap-${idx + 1}`,
        startSec: Number(((s.from + Math.min(10, s.transitionInFrames)) / fps).toFixed(3)),
        endSec: Number(Math.max((s.from + 20) / fps, (s.to - 8) / fps).toFixed(3)),
        text: s.clip.label,
        kicker: `0${idx + 1} · ${s.clip.type.toUpperCase()}`,
      }));
  }

  const colorGrade = {
    ...preset.colorGrade,
    ...(colorGradeOverride ? { preset: colorGradeOverride } : {}),
  };

  return {
    schemaVersion: 1,
    title,
    preset: presetName,
    width: dims.width,
    height: dims.height,
    fps,
    clips,
    colorGrade,
    captions: {
      style: captionStyleOverride ?? preset.captionStyle,
      position: 'bottom',
      fontSize: dims.height > dims.width ? Math.round(preset.captionFontSize * 0.85) : preset.captionFontSize,
      textColor: '#f8f7fc',
      accentColor: preset.accentColor,
      highlightColor: '#ffffff',
      bgOpacity: 0.74,
      safeMarginPx: dims.height > dims.width ? 148 : 68,
      cues: resolvedCues,
    },
    beatSync: { ...preset.beatSync },
    beatData: { ...beats, duration: Number(Math.max(beats.duration || 0, totalSec).toFixed(3)) },
    audio: {
      bgmSrc: bgmSrc ?? undefined,
      bgmVolume: 0.34,
      bgmStartSec: 0,
      fadeInSec: 0.6,
      fadeOutSec: 1.4,
      voiceoverSrc: voiceoverSrc ?? undefined,
      voiceoverVolume: 1,
      duckingFactor: 0.36,
      sfxEnabled,
      sfxVolume: 0.55,
      sfxCues,
    },
    branding: {
      watermark,
      showProgressBar: true,
      accentColor: preset.accentColor,
    },
  };
}

/**
 * Export an AutoEditPlan into an OpenFilm 0.5.2 compatible project folder
 * (`film.html` + `assets/`) so it can be opened directly in `workbench/`.
 */
export function exportOpenFilmProject(plan, { projectDir, publicRoot, renderedMp4Path }) {
  mkdirSync(join(projectDir, 'assets'), { recursive: true });
  const fps = plan.fps || 30;
  const layout = computePlanLayout(plan.clips);
  const totalSec = Number((layout.totalDurationInFrames / fps).toFixed(3));
  const sections = [];

  if (renderedMp4Path && existsSync(renderedMp4Path)) {
    const masterName = basename(renderedMp4Path);
    copyFileSync(renderedMp4Path, join(projectDir, 'assets', masterName));
    sections.push(`  <section><video id="autoedit-master" src="assets/${masterName}#t=0,${totalSec}"></video></section>`);
  } else {
    const mediaTags = [];
    for (const seg of layout.segments) {
      const c = seg.clip;
      if ((c.type === 'video' || c.type === 'image') && c.src && !/^(?:https?:|data:|blob:)/i.test(c.src)) {
        const abs = join(publicRoot, c.src);
        if (!existsSync(abs)) continue;
        const name = `${seg.index}-${basename(abs)}`;
        copyFileSync(abs, join(projectDir, 'assets', name));
        const dur = Number((c.durationFrames / fps).toFixed(3));
        const start = Number((c.trimStartSec ?? 0).toFixed(3));
        const tag = c.type === 'video' ? 'video' : 'img';
        mediaTags.push(`<${tag} id="${c.id}" src="assets/${name}#t=${start},${Number((start + dur).toFixed(3))}"></${tag}>`);
      }
    }
    if (mediaTags.length > 0) {
      sections.push(`  <section>\n    ${mediaTags.join('\n    ')}\n  </section>`);
    }
  }

  if (plan.audio?.bgmSrc && !/^(?:https?:|data:|blob:)/i.test(plan.audio.bgmSrc)) {
    const absBgm = join(publicRoot, plan.audio.bgmSrc);
    if (existsSync(absBgm)) {
      const bgmName = basename(absBgm);
      copyFileSync(absBgm, join(projectDir, 'assets', bgmName));
      sections.push(`  <section><audio id="autoedit-bgm" src="assets/${bgmName}#t=0,${totalSec}"></audio></section>`);
    }
  }

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${plan.width},height=${plan.height}">
<title>${esc(plan.title)}</title>
</head>
<body>
${sections.join('\n')}
</body>
</html>
`;
  writeFileSync(join(projectDir, 'film.html'), html, 'utf8');
  return join(projectDir, 'film.html');
}
