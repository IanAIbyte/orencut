import React, { useId } from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import type { TransitionConfig } from '../schema';
import { clamp, EASE, lerp } from '../beat-math';

interface TransitionLayerProps {
  config: TransitionConfig;
  /** 0 -> 1 over the overlap window */
  progress: number;
  outgoing: React.ReactNode;
  incoming: React.ReactNode;
}

/**
 * Dual-layer composited transition engine supporting 10 distinct parameterized
 * transitions: cross-dissolve, whip-pan, flash-cut, glitch-displace, light-leak,
 * iris-wipe, blinds-slice, zoom-punch, ink-wipe, and barndoor-split.
 */
export const TransitionStage: React.FC<TransitionLayerProps> = ({
  config,
  progress,
  outgoing,
  incoming,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { width, height } = useVideoConfig();
  const p = clamp(progress);
  const power = config.intensity;
  const accent = config.accentColor || '#a386fd';

  if (config.type === 'none') {
    return <AbsoluteFill>{p < 0.5 ? outgoing : incoming}</AbsoluteFill>;
  }

  switch (config.type) {
    case 'cross-dissolve': {
      const alpha = EASE.smooth(p);
      return (
        <AbsoluteFill>
          <AbsoluteFill style={{ opacity: 1 - alpha * 0.25 }}>{outgoing}</AbsoluteFill>
          <AbsoluteFill style={{ opacity: alpha }}>{incoming}</AbsoluteFill>
        </AbsoluteFill>
      );
    }

    case 'whip-pan': {
      const e = EASE.whip(p);
      const horizontal = config.direction === 'left' || config.direction === 'right';
      const sign = config.direction === 'left' || config.direction === 'up' ? -1 : 1;
      const outOffset = e * 100 * sign;
      const inOffset = (e - 1) * 100 * sign;
      // Velocity peaks at p = 0.5
      const vel = Math.sin(p * Math.PI);
      const blur = vel * 26 * power;
      const blurX = horizontal ? blur : 0;
      const blurY = horizontal ? 0 : blur;
      const filterId = `whip-${uid}`;

      return (
        <AbsoluteFill style={{ overflow: 'hidden', background: '#09090e' }}>
          <svg width={0} height={0} style={{ position: 'absolute' }}>
            <defs>
              <filter id={filterId}>
                <feGaussianBlur stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`} />
              </filter>
            </defs>
          </svg>
          <AbsoluteFill
            style={{
              transform: horizontal
                ? `translate3d(${outOffset.toFixed(2)}%, 0, 0) scale(${(1 - vel * 0.04).toFixed(4)})`
                : `translate3d(0, ${outOffset.toFixed(2)}%, 0) scale(${(1 - vel * 0.04).toFixed(4)})`,
              filter: blur > 0.6 ? `url(#${filterId})` : undefined,
            }}
          >
            {outgoing}
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              transform: horizontal
                ? `translate3d(${inOffset.toFixed(2)}%, 0, 0) scale(${(1 - vel * 0.04).toFixed(4)})`
                : `translate3d(0, ${inOffset.toFixed(2)}%, 0) scale(${(1 - vel * 0.04).toFixed(4)})`,
              filter: blur > 0.6 ? `url(#${filterId})` : undefined,
            }}
          >
            {incoming}
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }

    case 'flash-cut': {
      const flash = p < 0.45 ? EASE.expoOut(p / 0.45) : 1 - EASE.smooth((p - 0.45) / 0.55);
      const bloom = clamp(flash * 0.96 * power, 0, 1);
      return (
        <AbsoluteFill>
          <AbsoluteFill>{p < 0.45 ? outgoing : incoming}</AbsoluteFill>
          <AbsoluteFill
            style={{
              pointerEvents: 'none',
              opacity: bloom,
              background: `radial-gradient(ellipse at 50% 45%, #ffffff 0%, ${accent}cc 46%, rgba(255,248,236,0.92) 100%)`,
            }}
          />
        </AbsoluteFill>
      );
    }

    case 'glitch-displace': {
      const env = Math.sin(p * Math.PI);
      const showIncoming = p >= 0.5;
      const base = showIncoming ? incoming : outgoing;
      const alt = showIncoming ? outgoing : incoming;
      const shift = Math.sin(p * 37.3) * 28 * env * power;
      const rgbOffset = env * 14 * power;
      const sliceTop = ((Math.sin(p * 19.7) * 0.5 + 0.5) * 60 + 10).toFixed(1);
      const sliceBottom = (100 - Number(sliceTop) - 18).toFixed(1);

      return (
        <AbsoluteFill style={{ overflow: 'hidden', background: '#07070b' }}>
          <AbsoluteFill>{base}</AbsoluteFill>
          {/* Cyan chromatic offset */}
          <AbsoluteFill
            style={{
              transform: `translate3d(${(-rgbOffset).toFixed(1)}px, 0, 0)`,
              mixBlendMode: 'screen',
              opacity: env * 0.55,
              filter: 'hue-rotate(155deg) saturate(2.2)',
              pointerEvents: 'none',
            }}
          >
            {base}
          </AbsoluteFill>
          {/* Magenta chromatic offset */}
          <AbsoluteFill
            style={{
              transform: `translate3d(${rgbOffset.toFixed(1)}px, ${(env * 2).toFixed(1)}px, 0)`,
              mixBlendMode: 'screen',
              opacity: env * 0.45,
              filter: 'hue-rotate(-45deg) saturate(2.2)',
              pointerEvents: 'none',
            }}
          >
            {base}
          </AbsoluteFill>
          {/* Displaced tear band flashing the alternate shot */}
          <AbsoluteFill
            style={{
              clipPath: `inset(${sliceTop}% 0 ${sliceBottom}% 0)`,
              transform: `translate3d(${shift.toFixed(1)}px, 0, 0)`,
              opacity: clamp(env * 1.15),
            }}
          >
            {alt}
          </AbsoluteFill>
          {/* Scanline bar */}
          <AbsoluteFill
            style={{
              pointerEvents: 'none',
              opacity: env * 0.35,
              background:
                'repeating-linear-gradient(0deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 2px, transparent 2px, transparent 6px)',
            }}
          />
        </AbsoluteFill>
      );
    }

    case 'light-leak': {
      const alpha = EASE.smooth(clamp((p - 0.15) / 0.7));
      const burn = Math.sin(p * Math.PI);
      const sweepX = lerp(-20, 120, EASE.smooth(p));
      return (
        <AbsoluteFill>
          <AbsoluteFill>{outgoing}</AbsoluteFill>
          <AbsoluteFill style={{ opacity: alpha }}>{incoming}</AbsoluteFill>
          <AbsoluteFill
            style={{
              pointerEvents: 'none',
              mixBlendMode: 'screen',
              opacity: clamp(burn * 0.95 * power),
              background: `radial-gradient(ellipse 68% 92% at ${sweepX.toFixed(1)}% 48%, rgba(255,238,195,0.95) 0%, ${accent}bb 34%, rgba(235,88,52,0.52) 60%, transparent 82%)`,
            }}
          />
        </AbsoluteFill>
      );
    }

    case 'iris-wipe': {
      const e = EASE.expoOut(p);
      const maxR = Math.hypot(width, height) * 0.56;
      const radius = e * maxR;
      const ringAlpha = Math.sin(p * Math.PI);
      return (
        <AbsoluteFill>
          <AbsoluteFill>{outgoing}</AbsoluteFill>
          <AbsoluteFill
            style={{
              clipPath: `circle(${radius.toFixed(1)}px at 50% 50%)`,
            }}
          >
            {incoming}
          </AbsoluteFill>
          {/* Glowing iris rim */}
          <AbsoluteFill style={{ pointerEvents: 'none' }}>
            <svg width={width} height={height} style={{ display: 'block' }}>
              <circle
                cx={width / 2}
                cy={height / 2}
                r={Math.max(1, radius)}
                fill="none"
                stroke={accent}
                strokeWidth={Math.max(2, 8 * power * ringAlpha)}
                opacity={ringAlpha * 0.85}
              />
            </svg>
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }

    case 'blinds-slice': {
      const slices = Math.max(4, Math.min(20, config.slices || 10));
      const slicePct = 100 / slices;
      const fromRight = config.direction === 'right';
      return (
        <AbsoluteFill style={{ perspective: 1800, background: '#0c0b10', overflow: 'hidden' }}>
          {Array.from({ length: slices }, (_, i) => {
            const idx = fromRight ? slices - 1 - i : i;
            const stagger = (idx / Math.max(1, slices - 1)) * 0.42;
            const localP = clamp((p - stagger) / (1 - 0.42));
            const eased = EASE.snap(localP);
            const deg = -180 * eased;
            const showIn = eased >= 0.5;
            const leftPct = i * slicePct;
            const rightPct = Math.max(0, 100 - (i + 1) * slicePct);
            const spec = Math.sin(eased * Math.PI);
            const stripOriginX = `${(leftPct + slicePct / 2).toFixed(3)}%`;

            return (
              <AbsoluteFill
                key={i}
                style={{
                  clipPath: `inset(0 ${rightPct.toFixed(3)}% 0 ${leftPct.toFixed(3)}%)`,
                  transformOrigin: `${stripOriginX} 50%`,
                  transform: `rotateY(${(showIn ? deg + 180 : deg).toFixed(2)}deg)`,
                  backfaceVisibility: 'hidden',
                }}
              >
                {showIn ? incoming : outgoing}
                <AbsoluteFill
                  style={{
                    pointerEvents: 'none',
                    opacity: spec * 0.28,
                    background: `linear-gradient(90deg, rgba(255,255,255,0.55), transparent 40%, ${accent}55)`,
                  }}
                />
              </AbsoluteFill>
            );
          })}
        </AbsoluteFill>
      );
    }

    case 'zoom-punch': {
      const split = 0.48;
      const filterId = `zpunch-${uid}`;
      if (p < split) {
        const t = EASE.whip(p / split);
        const sc = lerp(1, 1 + 0.55 * power, t);
        const blur = t * 14 * power;
        return (
          <AbsoluteFill style={{ overflow: 'hidden', background: '#07070c' }}>
            <svg width={0} height={0} style={{ position: 'absolute' }}>
              <defs>
                <filter id={filterId}>
                  <feGaussianBlur stdDeviation={`${blur.toFixed(2)} ${blur.toFixed(2)}`} />
                </filter>
              </defs>
            </svg>
            <AbsoluteFill
              style={{
                transform: `scale(${sc.toFixed(4)})`,
                opacity: lerp(1, 0.35, t),
                filter: blur > 0.5 ? `url(#${filterId})` : undefined,
              }}
            >
              {outgoing}
            </AbsoluteFill>
          </AbsoluteFill>
        );
      }
      const t = EASE.expoOut((p - split) / (1 - split));
      const sc = lerp(1 + 0.42 * power, 1, t);
      const blur = (1 - t) * 12 * power;
      return (
        <AbsoluteFill style={{ overflow: 'hidden', background: '#07070c' }}>
          <svg width={0} height={0} style={{ position: 'absolute' }}>
            <defs>
              <filter id={filterId}>
                <feGaussianBlur stdDeviation={`${blur.toFixed(2)} ${blur.toFixed(2)}`} />
              </filter>
            </defs>
          </svg>
          <AbsoluteFill
            style={{
              transform: `scale(${sc.toFixed(4)})`,
              opacity: lerp(0.55, 1, t),
              filter: blur > 0.5 ? `url(#${filterId})` : undefined,
            }}
          >
            {incoming}
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }

    case 'ink-wipe': {
      const e = EASE.smooth(p);
      const maxR = Math.hypot(width, height) * 0.78;
      const r = e * maxR;
      const dispScale = lerp(42, 130, Math.sin(p * Math.PI)) * power;
      const maskId = `ink-mask-${uid}`;
      const filtId = `ink-filt-${uid}`;
      const cx = config.direction === 'left' ? width * 0.72 : config.direction === 'right' ? width * 0.28 : width * 0.5;
      const cy = config.direction === 'up' ? height * 0.72 : config.direction === 'down' ? height * 0.28 : height * 0.46;

      return (
        <AbsoluteFill>
          <AbsoluteFill>{outgoing}</AbsoluteFill>
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          >
            <defs>
              <filter id={filtId} x="-25%" y="-25%" width="150%" height="150%">
                <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={3} seed={11} result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale={dispScale} xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <mask id={maskId}>
                <rect width={width} height={height} fill="black" />
                <circle cx={cx} cy={cy} r={Math.max(0, r)} fill="white" filter={`url(#${filtId})`} />
              </mask>
            </defs>
            {/* Fibrous ink halo slightly ahead of incoming reveal */}
            <circle
              cx={cx}
              cy={cy}
              r={Math.max(0, r + 24 * Math.sin(p * Math.PI))}
              fill={accent}
              opacity={Math.sin(p * Math.PI) * 0.78}
              filter={`url(#${filtId})`}
            />
            <foreignObject width={width} height={height} mask={`url(#${maskId})`}>
              <div style={{ width, height, position: 'relative' }}>{incoming}</div>
            </foreignObject>
          </svg>
        </AbsoluteFill>
      );
    }

    case 'barndoor-split': {
      const e = EASE.expoOut(p);
      const vertical = config.direction === 'up' || config.direction === 'down';
      const inset = (1 - e) * 50;
      const seamAlpha = Math.sin(p * Math.PI);
      return (
        <AbsoluteFill>
          <AbsoluteFill>{outgoing}</AbsoluteFill>
          <AbsoluteFill
            style={{
              clipPath: vertical
                ? `inset(${inset.toFixed(2)}% 0 ${inset.toFixed(2)}% 0)`
                : `inset(0 ${inset.toFixed(2)}% 0 ${inset.toFixed(2)}%)`,
            }}
          >
            {incoming}
          </AbsoluteFill>
          {/* Twin glowing door seams */}
          {seamAlpha > 0.02 && (
            <>
              <div
                style={{
                  position: 'absolute',
                  pointerEvents: 'none',
                  opacity: seamAlpha * 0.9,
                  background: accent,
                  boxShadow: `0 0 18px ${accent}`,
                  ...(vertical
                    ? { left: 0, right: 0, top: `${inset.toFixed(2)}%`, height: 3 }
                    : { top: 0, bottom: 0, left: `${inset.toFixed(2)}%`, width: 3 }),
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  pointerEvents: 'none',
                  opacity: seamAlpha * 0.9,
                  background: accent,
                  boxShadow: `0 0 18px ${accent}`,
                  ...(vertical
                    ? { left: 0, right: 0, bottom: `${inset.toFixed(2)}%`, height: 3 }
                    : { top: 0, bottom: 0, right: `${inset.toFixed(2)}%`, width: 3 }),
                }}
              />
            </>
          )}
        </AbsoluteFill>
      );
    }
  }
};
