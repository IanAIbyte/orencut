import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { BeatData, BeatSyncConfig } from '../schema';
import { clamp, dampedSettle, sampleBeatAt } from '../beat-math';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export const BeatReactor: React.FC<{
  config: BeatSyncConfig;
  beatData?: BeatData;
  children: React.ReactNode;
}> = ({ config, beatData, children }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  if (!config.enabled || config.mode === 'none' || !beatData) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const timeSec = Math.max(0, (frame - config.audioOffsetFrames) / fps);
  const sample = sampleBeatAt(timeSec, beatData, config.everyNBeats);

  const modeScale = config.mode === 'club' ? 1.25 : config.mode === 'punch' ? 0.9 : 0.45;
  const strength = config.pulseStrength * modeScale;

  // Restrained, musical impulses: strongest on topSlams, gentle on N-beat downbeats
  const slamDtFrames = sample.timeSinceSlamSec * fps;
  const slamPulse =
    sample.timeSinceSlamSec < 0.45
      ? Math.max(0, dampedSettle(slamDtFrames, 0.14, 0.24)) * 0.036 * strength
      : 0;
  const downbeatPulse =
    sample.isDownbeat && sample.timeSinceBeatSec < 0.24
      ? Math.exp(-sample.timeSinceBeatSec * 15) * 0.014 * strength
      : 0;

  const scale = 1 + slamPulse + downbeatPulse;
  const flashAlpha =
    config.flashAccent && sample.timeSinceSlamSec < 0.28
      ? Math.exp(-sample.timeSinceSlamSec * 12) * 0.28 * clamp(strength, 0, 1.4)
      : 0;
  const chromaAlpha =
    config.chromaticHit && sample.timeSinceSlamSec < 0.22
      ? Math.exp(-sample.timeSinceSlamSec * 14) * 0.42 * clamp(strength, 0, 1.4)
      : 0;

  const isPortrait = height > width;
  const hudScale = isPortrait ? width / 1080 : width / 1920;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: scale > 1.0005 ? `scale(${scale.toFixed(4)})` : undefined,
          willChange: 'transform',
        }}
      >
        {children}
      </AbsoluteFill>

      {/* Brief chromatic edge fringe on major slam hits */}
      {chromaAlpha > 0.02 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'screen',
            opacity: chromaAlpha,
            boxShadow: `inset 8px 0 28px rgba(34,211,238,0.65), inset -8px 0 28px rgba(244,114,182,0.65)`,
          }}
        />
      )}

      {/* Subtle rim bloom on slam beat */}
      {flashAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: 'screen',
            opacity: flashAlpha,
            background: `radial-gradient(ellipse at 50% 50%, transparent 55%, ${config.accentColor}aa 100%)`,
          }}
        />
      )}

      {/* Optional compact beat-sync HUD */}
      {config.showBeatHud && (
        <div
          style={{
            position: 'absolute',
            top: Math.round(24 * hudScale),
            right: Math.round(28 * hudScale),
            zIndex: 70,
            display: 'flex',
            alignItems: 'center',
            gap: Math.round(10 * hudScale),
            padding: `${Math.round(7 * hudScale)}px ${Math.round(13 * hudScale)}px`,
            borderRadius: 999,
            background: 'rgba(12, 12, 18, 0.68)',
            border: '1px solid rgba(255,255,255,0.14)',
            backdropFilter: 'blur(12px)',
            fontFamily: MONO,
            fontSize: Math.max(11, Math.round(13 * hudScale)),
            color: '#f2f1f8',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: Math.max(7, Math.round(8 * hudScale)),
              height: Math.max(7, Math.round(8 * hudScale)),
              borderRadius: '50%',
              background: config.accentColor,
              transform: `scale(${(1 + Math.exp(-sample.beatPhase * 5) * 0.55).toFixed(2)})`,
              boxShadow: `0 0 10px ${config.accentColor}`,
            }}
          />
          <span>{Math.round(beatData.bpm)} BPM</span>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2.5, height: Math.round(16 * hudScale) }}>
            {Array.from({ length: 8 }, (_, idx) => {
              const wave = Math.abs(Math.sin((frame * 0.16 + idx * 0.72) % (Math.PI * 2)));
              const barH = clamp(0.18 + sample.rmsEnergy * 0.55 + Math.exp(-sample.beatPhase * 4) * wave * 0.45, 0.15, 1);
              return (
                <span
                  key={idx}
                  style={{
                    width: Math.max(2, Math.round(3 * hudScale)),
                    height: `${Math.round(barH * 100)}%`,
                    borderRadius: 2,
                    background: idx % 2 === 0 ? config.accentColor : '#ffffffbb',
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
