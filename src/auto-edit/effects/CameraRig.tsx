import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { BeatData, CameraConfig } from '../schema';
import { clamp, dampedSettle, EASE, handheldDrift, lerp, sampleBeatAt } from '../beat-math';

export const CameraRig: React.FC<{
  config: CameraConfig;
  durationFrames: number;
  globalStartFrame: number;
  beatData?: BeatData;
  children: React.ReactNode;
}> = ({ config, durationFrames, globalStartFrame, beatData, children }) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (config.type === 'static' || config.intensity <= 0.001) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const dur = Math.max(1, durationFrames);
  const progress = clamp(localFrame / dur);
  const amp = config.intensity;
  const baseScale = Math.max(1, config.overscan);

  let scale = baseScale;
  let txPct = 0;
  let tyPct = 0;
  let rotDeg = config.rotationDeg;
  let blurPx = 0;

  const dirX = config.direction === 'left' ? -1 : config.direction === 'right' ? 1 : 0;
  const dirY = config.direction === 'up' ? -1 : config.direction === 'down' ? 1 : 0;

  switch (config.type) {
    case 'ken-burns': {
      const eased = EASE.smooth(progress);
      scale = lerp(baseScale, baseScale + 0.1 * amp, eased);
      txPct = lerp(-1.8 * dirX * amp, 1.8 * dirX * amp, eased);
      tyPct = lerp(-1.2 * (dirY || 0.35) * amp, 1.2 * (dirY || 0.35) * amp, eased);
      break;
    }
    case 'push-in': {
      const eased = EASE.expoOut(progress);
      scale = lerp(baseScale, baseScale + 0.14 * amp, eased);
      break;
    }
    case 'pull-out': {
      const eased = EASE.expoOut(progress);
      scale = lerp(baseScale + 0.15 * amp, baseScale, eased);
      break;
    }
    case 'pan-glide': {
      const eased = EASE.smooth(progress);
      scale = Math.max(baseScale, 1.06 + 0.04 * amp);
      const span = 3.2 * amp;
      txPct = lerp(-span * (dirX || 1), span * (dirX || 1), eased);
      tyPct = lerp(-span * 0.65 * dirY, span * 0.65 * dirY, eased);
      break;
    }
    case 'handheld': {
      const drift = handheldDrift(globalStartFrame + localFrame, 0.65 * amp);
      scale = Math.max(baseScale, 1.05 + 0.025 * amp);
      txPct = drift.x;
      tyPct = drift.y;
      rotDeg += drift.rotDeg * 1.4;
      break;
    }
    case 'crash-zoom': {
      const zoomDur = Math.min(18, Math.max(8, Math.round(dur * 0.22)));
      const t = clamp(localFrame / zoomDur);
      const punch = EASE.expoOut(t);
      const settle = localFrame > zoomDur ? dampedSettle(localFrame - zoomDur, 0.16, 0.22) * 0.035 * amp : 0;
      const slowDrift = lerp(0, 0.04 * amp, progress);
      scale = lerp(baseScale, baseScale + 0.22 * amp, punch) + settle + slowDrift;
      // Motion blur peaks right during rapid zoom impulse
      blurPx = t < 0.92 ? Math.sin(t * Math.PI) * 5.5 * amp : 0;
      break;
    }
    case 'dutch-drift': {
      const eased = EASE.smooth(progress);
      const baseTilt = config.rotationDeg !== 0 ? config.rotationDeg : 3.2;
      scale = Math.max(baseScale, 1.1 + 0.04 * amp);
      rotDeg = lerp(-baseTilt * 0.45 * amp, baseTilt * amp, eased);
      txPct = lerp(-1.2 * amp, 1.2 * amp, eased);
      break;
    }
    case 'beat-breathe': {
      const globalTimeSec = (globalStartFrame + localFrame) / fps;
      const sample = sampleBeatAt(globalTimeSec, beatData, 2);
      const breathe = Math.exp(-sample.beatPhase * 4.2) * 0.045 * amp;
      const slowPush = lerp(0, 0.05 * amp, progress);
      scale = baseScale + slowPush + breathe;
      break;
    }
  }

  const originX = `${(clamp(config.focusX) * 100).toFixed(1)}%`;
  const originY = `${(clamp(config.focusY) * 100).toFixed(1)}%`;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {blurPx > 0.35 && (
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <defs>
            <filter id={`cam-blur-${uid}`}>
              <feGaussianBlur stdDeviation={`${(blurPx * 0.8).toFixed(2)} ${(blurPx * 0.8).toFixed(2)}`} />
            </filter>
          </defs>
        </svg>
      )}
      <AbsoluteFill
        style={{
          transformOrigin: `${originX} ${originY}`,
          transform: `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)}) rotate(${rotDeg.toFixed(3)}deg)`,
          filter: blurPx > 0.35 ? `url(#cam-blur-${uid})` : undefined,
          willChange: 'transform',
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
