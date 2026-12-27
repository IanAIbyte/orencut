import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { ColorGradeConfig, ColorGradePreset } from '../schema';
import { clamp } from '../beat-math';

interface GradeLook {
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  hueRotate: number;
  grayscale: number;
  shadowTint: string;
  highlightTint: string;
  tintOpacity: number;
  liftColor: string;
  defaultFade: number;
}

const LOOK_PRESETS: Record<ColorGradePreset, GradeLook> = {
  neutral: {
    brightness: 1,
    contrast: 1,
    saturate: 1,
    sepia: 0,
    hueRotate: 0,
    grayscale: 0,
    shadowTint: 'transparent',
    highlightTint: 'transparent',
    tintOpacity: 0,
    liftColor: '#121218',
    defaultFade: 0,
  },
  'cinematic-teal-orange': {
    brightness: 0.97,
    contrast: 1.12,
    saturate: 1.08,
    sepia: 0.08,
    hueRotate: -5,
    grayscale: 0,
    shadowTint: 'rgba(12, 74, 96, 0.42)',
    highlightTint: 'rgba(245, 152, 66, 0.28)',
    tintOpacity: 0.55,
    liftColor: '#0e1920',
    defaultFade: 0.05,
  },
  'film-kodak': {
    brightness: 1.02,
    contrast: 1.06,
    saturate: 1.05,
    sepia: 0.16,
    hueRotate: -4,
    grayscale: 0,
    shadowTint: 'rgba(42, 34, 24, 0.34)',
    highlightTint: 'rgba(255, 214, 145, 0.32)',
    tintOpacity: 0.48,
    liftColor: '#1e1915',
    defaultFade: 0.08,
  },
  'cyberpunk-neon': {
    brightness: 0.99,
    contrast: 1.2,
    saturate: 1.32,
    sepia: 0,
    hueRotate: -10,
    grayscale: 0,
    shadowTint: 'rgba(14, 165, 233, 0.34)',
    highlightTint: 'rgba(236, 72, 153, 0.32)',
    tintOpacity: 0.52,
    liftColor: '#110c24',
    defaultFade: 0.03,
  },
  'noir-mono': {
    brightness: 0.98,
    contrast: 1.28,
    saturate: 0,
    sepia: 0.04,
    hueRotate: 0,
    grayscale: 1,
    shadowTint: 'rgba(10, 12, 18, 0.35)',
    highlightTint: 'rgba(242, 244, 250, 0.14)',
    tintOpacity: 0.35,
    liftColor: '#141416',
    defaultFade: 0.05,
  },
  'editorial-warm': {
    brightness: 1.01,
    contrast: 1.03,
    saturate: 0.9,
    sepia: 0.12,
    hueRotate: -2,
    grayscale: 0,
    shadowTint: 'rgba(54, 41, 32, 0.28)',
    highlightTint: 'rgba(248, 230, 200, 0.28)',
    tintOpacity: 0.4,
    liftColor: '#1f1b17',
    defaultFade: 0.07,
  },
  'nordic-cool': {
    brightness: 1.0,
    contrast: 1.07,
    saturate: 0.82,
    sepia: 0,
    hueRotate: 8,
    grayscale: 0,
    shadowTint: 'rgba(30, 58, 92, 0.38)',
    highlightTint: 'rgba(204, 228, 255, 0.22)',
    tintOpacity: 0.45,
    liftColor: '#111824',
    defaultFade: 0.04,
  },
  'fuji-vibrant': {
    brightness: 1.03,
    contrast: 1.07,
    saturate: 1.16,
    sepia: 0.03,
    hueRotate: -2,
    grayscale: 0,
    shadowTint: 'rgba(20, 68, 72, 0.2)',
    highlightTint: 'rgba(255, 244, 214, 0.18)',
    tintOpacity: 0.32,
    liftColor: '#12161c',
    defaultFade: 0.02,
  },
};

export const ColorGrade: React.FC<{
  config: ColorGradeConfig;
  children: React.ReactNode;
}> = ({ config, children }) => {
  const frame = useCurrentFrame();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const look = LOOK_PRESETS[config.preset] ?? LOOK_PRESETS.neutral;

  const brightness = clamp(look.brightness * config.exposure, 0.4, 1.8);
  const contrast = clamp(look.contrast * config.contrast, 0.5, 2.0);
  const saturate = clamp(look.saturate * config.saturation, 0, 2.5);
  const sepia = clamp(look.sepia + Math.max(0, config.temperature) * 0.2, 0, 0.65);
  const hueRotate = look.hueRotate + config.tint * 24 - Math.min(0, config.temperature) * 14;
  const grayscale = look.grayscale;

  const filterParts = [
    brightness !== 1 ? `brightness(${brightness.toFixed(3)})` : '',
    contrast !== 1 ? `contrast(${contrast.toFixed(3)})` : '',
    saturate !== 1 ? `saturate(${saturate.toFixed(3)})` : '',
    sepia > 0.005 ? `sepia(${sepia.toFixed(3)})` : '',
    Math.abs(hueRotate) > 0.2 ? `hue-rotate(${hueRotate.toFixed(1)}deg)` : '',
    grayscale > 0 ? `grayscale(${grayscale.toFixed(2)})` : '',
  ].filter(Boolean);

  const effectiveFade = clamp(Math.max(config.fade, look.defaultFade * 0.5), 0, 0.35);
  const vignette = clamp(config.vignette, 0, 1);
  const grain = clamp(config.grain, 0, 1);
  const letterboxPct = clamp(config.letterbox, 0, 0.16) * 100;
  const bloom = clamp(config.bloom, 0, 1);

  // Subtle temperature tint layer for manual warm/cool tuning
  const tempOverlay =
    Math.abs(config.temperature) > 0.04
      ? config.temperature > 0
        ? `rgba(255, 178, 92, ${(config.temperature * 0.16).toFixed(3)})`
        : `rgba(82, 168, 255, ${(-config.temperature * 0.16).toFixed(3)})`
      : null;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: filterParts.length > 0 ? filterParts.join(' ') : undefined }}>
        {children}
      </AbsoluteFill>

      {/* Split-tone color wash */}
      {look.tintOpacity > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'soft-light',
            opacity: look.tintOpacity,
            background: `linear-gradient(155deg, ${look.highlightTint} 0%, transparent 48%, ${look.shadowTint} 100%)`,
          }}
        />
      )}

      {/* Manual temperature adjustment wash */}
      {tempOverlay && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'soft-light',
            background: tempOverlay,
          }}
        />
      )}

      {/* Matte film black-point lift */}
      {effectiveFade > 0.005 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'lighten',
            opacity: effectiveFade,
            background: look.liftColor,
          }}
        />
      )}

      {/* Soft highlight bloom */}
      {bloom > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'screen',
            opacity: bloom * 0.32,
            background:
              'radial-gradient(ellipse at 50% 38%, rgba(255,250,240,0.45), rgba(255,255,255,0.08) 52%, transparent 78%)',
          }}
        />
      )}

      {/* Deterministic animated film grain (2-frame cadence like 15fps cinema grain) */}
      {grain > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'overlay',
            opacity: grain * 0.36,
          }}
        >
          <svg width="100%" height="100%" style={{ display: 'block' }}>
            <filter id={`cg-grain-${uid}`}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.82"
                numOctaves={2}
                seed={1 + (Math.floor(frame / 2) % 24)}
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#cg-grain-${uid})`} />
          </svg>
        </AbsoluteFill>
      )}

      {/* Edge vignette */}
      {vignette > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(ellipse at 50% 50%, transparent 48%, rgba(4, 4, 10, ${(
              vignette * 0.82
            ).toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* Anamorphic cinema letterbox bars */}
      {letterboxPct > 0.1 && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: `${letterboxPct.toFixed(2)}%`,
              background: '#050508',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: `${letterboxPct.toFixed(2)}%`,
              background: '#050508',
              pointerEvents: 'none',
            }}
          />
        </>
      )}
    </AbsoluteFill>
  );
};
