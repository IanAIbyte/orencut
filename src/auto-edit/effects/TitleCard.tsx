import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { TitleCardProps, TitleCardTheme } from '../schema';
import { clamp, EASE } from '../beat-math';

const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", Inter, system-ui, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

interface ThemeTokens {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  gridColor: string;
  pillBg: string;
  pillBorder: string;
}

const THEMES: Record<TitleCardTheme, ThemeTokens> = {
  'dark-gold': {
    bg: 'radial-gradient(ellipse at 50% 35%, #231d14 0%, #100e0b 68%, #080706 100%)',
    ink: '#f8f2e4',
    muted: '#d8ccb4',
    accent: '#ffb433',
    gridColor: 'rgba(255, 180, 51, 0.07)',
    pillBg: 'rgba(255, 180, 51, 0.12)',
    pillBorder: 'rgba(255, 180, 51, 0.36)',
  },
  'ink-paper': {
    bg: 'radial-gradient(ellipse at 50% 42%, #faf8f3 0%, #efeae0 100%)',
    ink: '#1d1a16',
    muted: '#5f594f',
    accent: '#c25934',
    gridColor: 'rgba(29, 26, 22, 0.05)',
    pillBg: 'rgba(194, 89, 52, 0.10)',
    pillBorder: 'rgba(194, 89, 52, 0.34)',
  },
  'midnight-neon': {
    bg: 'radial-gradient(ellipse at 50% 30%, #131b36 0%, #090c18 65%, #05060c 100%)',
    ink: '#eef6ff',
    muted: '#94a7c8',
    accent: '#22d3ee',
    gridColor: 'rgba(34, 211, 238, 0.08)',
    pillBg: 'rgba(34, 211, 238, 0.12)',
    pillBorder: 'rgba(34, 211, 238, 0.38)',
  },
  'gradient-violet': {
    bg: 'radial-gradient(ellipse at 50% 32%, #2b1d4e 0%, #130f22 65%, #090812 100%)',
    ink: '#f7f5ff',
    muted: '#b6aed0',
    accent: '#a386fd',
    gridColor: 'rgba(163, 134, 253, 0.08)',
    pillBg: 'rgba(163, 134, 253, 0.14)',
    pillBorder: 'rgba(163, 134, 253, 0.42)',
  },
  'minimal-light': {
    bg: 'linear-gradient(160deg, #ffffff 0%, #f1f4fb 100%)',
    ink: '#141926',
    muted: '#5b6478',
    accent: '#2563eb',
    gridColor: 'rgba(20, 25, 38, 0.045)',
    pillBg: 'rgba(37, 99, 235, 0.09)',
    pillBorder: 'rgba(37, 99, 235, 0.28)',
  },
};

export const TitleCardScene: React.FC<{ config: TitleCardProps }> = ({ config }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const theme = THEMES[config.theme] ?? THEMES['dark-gold'];
  const accent = config.accentColor || theme.accent;
  const isPortrait = height > width;
  const s = isPortrait ? width / 1080 : width / 1920;

  const kickerT = EASE.expoOut(clamp((frame - 3) / 14));
  const titleT = EASE.expoOut(clamp((frame - 8) / 18));
  const ruleT = EASE.expoOut(clamp((frame - 14) / 20));
  const subT = EASE.smooth(clamp((frame - 18) / 16));
  const metricT = EASE.backOut(clamp((frame - 10) / 18));

  const alignLeft = config.layout === 'editorial-left';
  const splitMetric = config.layout === 'split-metric' && Boolean(config.metric) && !isPortrait;

  return (
    <AbsoluteFill
      style={{
        background: theme.bg,
        color: theme.ink,
        fontFamily: SANS,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural grid */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
          backgroundSize: `${Math.round(72 * s)}px ${Math.round(72 * s)}px`,
          pointerEvents: 'none',
        }}
      />

      {/* Ambient corner accent glow */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 22% 18%, ${accent}22 0%, transparent 48%), radial-gradient(circle at 82% 84%, ${accent}1a 0%, transparent 46%)`,
          pointerEvents: 'none',
        }}
      />

      <AbsoluteFill
        style={{
          padding: `${Math.round(110 * s)}px ${Math.round((isPortrait ? 76 : 140) * s)}px`,
          display: 'flex',
          flexDirection: splitMetric ? 'row' : 'column',
          justifyContent: 'center',
          alignItems: splitMetric ? 'center' : alignLeft ? 'flex-start' : 'center',
          gap: Math.round((splitMetric ? 90 : 24) * s),
          textAlign: alignLeft || splitMetric ? 'left' : 'center',
        }}
      >
        <div
          style={{
            flex: splitMetric ? '1 1 62%' : undefined,
            display: 'flex',
            flexDirection: 'column',
            alignItems: alignLeft || splitMetric ? 'flex-start' : 'center',
            gap: Math.round(22 * s),
            maxWidth: splitMetric ? undefined : Math.round((isPortrait ? 920 : 1420) * s),
          }}
        >
          {(config.kicker || config.badge) && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: Math.round(12 * s),
                opacity: kickerT,
                transform: `translateY(${((1 - kickerT) * 16 * s).toFixed(1)}px)`,
              }}
            >
              {config.badge && (
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: Math.round(18 * s),
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    padding: `${Math.round(5 * s)}px ${Math.round(14 * s)}px`,
                    borderRadius: 999,
                    background: theme.pillBg,
                    border: `1px solid ${theme.pillBorder}`,
                    color: accent,
                  }}
                >
                  {config.badge}
                </span>
              )}
              {config.kicker && (
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: Math.round(20 * s),
                    fontWeight: 600,
                    letterSpacing: '0.2em',
                    textTransform: 'uppercase',
                    color: accent,
                  }}
                >
                  {config.kicker}
                </span>
              )}
            </div>
          )}

          <h1
            style={{
              margin: 0,
              fontSize: Math.round((isPortrait ? 76 : splitMetric ? 82 : 96) * s),
              fontWeight: 850,
              letterSpacing: '-0.03em',
              lineHeight: 1.12,
              opacity: titleT,
              transform: `translateY(${((1 - titleT) * 28 * s).toFixed(1)}px)`,
            }}
          >
            {config.title}
          </h1>

          <div
            style={{
              width: Math.round(160 * s * ruleT),
              height: Math.max(3, Math.round(5 * s)),
              borderRadius: 999,
              background: accent,
              boxShadow: `0 0 24px ${accent}77`,
            }}
          />

          {config.subtitle && (
            <p
              style={{
                margin: 0,
                fontSize: Math.round((isPortrait ? 32 : 34) * s),
                fontWeight: 500,
                lineHeight: 1.5,
                color: theme.muted,
                opacity: subT,
                transform: `translateY(${((1 - subT) * 16 * s).toFixed(1)}px)`,
              }}
            >
              {config.subtitle}
            </p>
          )}
        </div>

        {splitMetric && config.metric && (
          <div
            style={{
              flex: '0 0 auto',
              padding: `${Math.round(42 * s)}px ${Math.round(54 * s)}px`,
              borderRadius: Math.round(24 * s),
              background: theme.pillBg,
              border: `1px solid ${theme.pillBorder}`,
              boxShadow: `0 24px 64px rgba(0,0,0,0.32)`,
              opacity: clamp(metricT),
              transform: `scale(${(0.84 + 0.16 * metricT).toFixed(3)})`,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: MONO,
                fontSize: Math.round(124 * s),
                fontWeight: 900,
                lineHeight: 1,
                color: accent,
                letterSpacing: '-0.04em',
              }}
            >
              {config.metric}
            </div>
            <div
              style={{
                marginTop: Math.round(14 * s),
                fontFamily: MONO,
                fontSize: Math.round(18 * s),
                letterSpacing: '0.18em',
                color: theme.muted,
                textTransform: 'uppercase',
              }}
            >
              {config.metricLabel ?? 'SCENES & VFX'}
            </div>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
