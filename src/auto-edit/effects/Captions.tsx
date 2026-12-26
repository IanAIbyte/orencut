import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CaptionConfig } from '../schema';
import { clamp, EASE, resolveCaptionWords } from '../beat-math';

const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", Inter, system-ui, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export const CaptionsOverlay: React.FC<{ config: CaptionConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  if (config.style === 'none' || config.cues.length === 0) return null;

  const timeSec = frame / fps;
  const activeCue = config.cues.find((c) => timeSec >= c.startSec && timeSec < c.endSec);
  if (!activeCue) return null;

  const isPortrait = height > width;
  const scaleFactor = isPortrait ? width / 1080 : width / 1920;
  const fontSize = Math.round(config.fontSize * scaleFactor);
  const safeMargin = Math.round(config.safeMarginPx * scaleFactor);

  const localSec = timeSec - activeCue.startSec;
  const cueDur = Math.max(0.1, activeCue.endSec - activeCue.startSec);
  const enterT = EASE.expoOut(clamp(localSec / 0.22));
  const exitT = EASE.smooth(clamp((activeCue.endSec - timeSec) / 0.18));
  const alpha = enterT * exitT;

  const posStyle: React.CSSProperties =
    config.position === 'top'
      ? { top: safeMargin, alignItems: 'flex-start' }
      : config.position === 'center'
        ? { top: 0, bottom: 0, alignItems: 'center' }
        : { bottom: safeMargin, alignItems: 'flex-end' };

  const words = resolveCaptionWords(activeCue);
  const highlightedSet = new Set((activeCue.highlightWords ?? []).map((w) => w.toLowerCase()));

  const wrapperStyle: React.CSSProperties = {
    position: 'absolute',
    left: Math.round(width * 0.06),
    right: Math.round(width * 0.06),
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
    zIndex: 60,
    opacity: alpha,
    ...posStyle,
  };

  switch (config.style) {
    case 'karaoke-pop': {
      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div style={wrapperStyle}>
            <div
              style={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: Math.round(8 * scaleFactor),
                maxWidth: '92%',
                transform: `translateY(${((1 - enterT) * 18 * scaleFactor).toFixed(1)}px)`,
              }}
            >
              {activeCue.kicker && (
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: Math.max(13, Math.round(fontSize * 0.34)),
                    letterSpacing: '0.16em',
                    textTransform: 'uppercase',
                    color: config.accentColor,
                    background: `rgba(12, 11, 20, ${clamp(config.bgOpacity * 0.92).toFixed(2)})`,
                    padding: `${Math.round(4 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px`,
                    borderRadius: 999,
                    border: `1px solid ${config.accentColor}55`,
                  }}
                >
                  {activeCue.kicker}
                </span>
              )}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: `${Math.round(4 * scaleFactor)}px ${Math.round(6 * scaleFactor)}px`,
                  padding: `${Math.round(14 * scaleFactor)}px ${Math.round(24 * scaleFactor)}px`,
                  borderRadius: Math.round(18 * scaleFactor),
                  background: `rgba(13, 12, 22, ${config.bgOpacity.toFixed(2)})`,
                  border: '1px solid rgba(255,255,255,0.12)',
                  boxShadow: '0 14px 40px rgba(0,0,0,0.45)',
                  fontFamily: SANS,
                  fontSize,
                  fontWeight: 800,
                  lineHeight: 1.28,
                }}
              >
                {words.map((w, i) => {
                  const isActive = timeSec >= w.startSec && timeSec < w.endSec;
                  const isPassed = timeSec >= w.endSec;
                  const isExplicit = highlightedSet.has(w.text.toLowerCase());
                  const wordAge = clamp((timeSec - w.startSec) / 0.14);
                  const pop = isActive ? 1 + Math.sin(wordAge * Math.PI) * 0.14 : 1;
                  const color = isActive
                    ? config.accentColor
                    : isExplicit
                      ? config.highlightColor
                      : isPassed
                        ? config.textColor
                        : 'rgba(248,247,252,0.52)';
                  return (
                    <span
                      key={i}
                      style={{
                        display: 'inline-block',
                        color,
                        transform: `scale(${pop.toFixed(3)}) translateY(${isActive ? (-3 * scaleFactor).toFixed(1) : '0'}px)`,
                        textShadow: isActive ? `0 0 22px ${config.accentColor}77` : '0 2px 10px rgba(0,0,0,0.45)',
                      }}
                    >
                      {w.text}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    case 'kinetic-word': {
      // High-energy short-form: displays active chunk of 2-3 words slamming into focus
      const activeIdx = Math.max(
        0,
        words.findIndex((w) => timeSec >= w.startSec && timeSec < w.endSec),
      );
      const chunkSize = isPortrait ? 2 : 3;
      const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const slice = words.slice(chunkStart, chunkStart + chunkSize);
      const activeWord = words[activeIdx];
      const punch = activeWord ? EASE.backOut(clamp((timeSec - activeWord.startSec) / 0.15)) : 1;
      const tilt = (activeIdx % 2 === 0 ? -1 : 1) * 1.4;

      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div style={wrapperStyle}>
            <div
              style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: Math.round(10 * scaleFactor),
                transform: `scale(${(0.84 + 0.16 * punch).toFixed(3)}) rotate(${tilt.toFixed(1)}deg)`,
                fontFamily: SANS,
                fontSize: Math.round(fontSize * 1.2),
                fontWeight: 900,
                letterSpacing: '-0.02em',
                lineHeight: 1.15,
              }}
            >
              {slice.map((w, idx) => {
                const isCurrent = chunkStart + idx === activeIdx;
                return (
                  <span
                    key={chunkStart + idx}
                    style={{
                      display: 'inline-block',
                      padding: `${Math.round(6 * scaleFactor)}px ${Math.round(16 * scaleFactor)}px`,
                      borderRadius: Math.round(12 * scaleFactor),
                      background: isCurrent ? config.accentColor : `rgba(12, 11, 20, ${config.bgOpacity.toFixed(2)})`,
                      color: isCurrent ? '#0c0a14' : config.textColor,
                      boxShadow: isCurrent
                        ? `0 12px 34px ${config.accentColor}66`
                        : '0 8px 24px rgba(0,0,0,0.45)',
                    }}
                  >
                    {w.text}
                  </span>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    case 'editorial-bar': {
      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div style={{ ...wrapperStyle, justifyContent: 'flex-start' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                maxWidth: isPortrait ? '96%' : '76%',
                background: `rgba(18, 17, 23, ${clamp(config.bgOpacity + 0.12).toFixed(2)})`,
                borderRadius: Math.round(10 * scaleFactor),
                overflow: 'hidden',
                boxShadow: '0 14px 38px rgba(0,0,0,0.4)',
                transform: `translateX(${((1 - enterT) * -32 * scaleFactor).toFixed(1)}px)`,
              }}
            >
              <div style={{ width: Math.max(5, Math.round(8 * scaleFactor)), background: config.accentColor }} />
              <div style={{ padding: `${Math.round(14 * scaleFactor)}px ${Math.round(22 * scaleFactor)}px` }}>
                {activeCue.kicker && (
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: Math.max(12, Math.round(fontSize * 0.34)),
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                      color: config.accentColor,
                      marginBottom: Math.round(4 * scaleFactor),
                    }}
                  >
                    {activeCue.kicker}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: SANS,
                    fontSize,
                    fontWeight: 700,
                    color: config.textColor,
                    lineHeight: 1.32,
                  }}
                >
                  {activeCue.text}
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    case 'glass-pill': {
      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div style={wrapperStyle}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: Math.round(14 * scaleFactor),
                maxWidth: '90%',
                padding: `${Math.round(14 * scaleFactor)}px ${Math.round(28 * scaleFactor)}px`,
                borderRadius: 999,
                background: `rgba(255, 255, 255, ${clamp(0.14 + config.bgOpacity * 0.18, 0.12, 0.38).toFixed(2)})`,
                backdropFilter: 'blur(20px) saturate(1.4)',
                WebkitBackdropFilter: 'blur(20px) saturate(1.4)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                boxShadow: '0 16px 44px rgba(0, 0, 0, 0.28)',
                transform: `translateY(${((1 - enterT) * 14 * scaleFactor).toFixed(1)}px) scale(${(0.95 + 0.05 * enterT).toFixed(3)})`,
              }}
            >
              <span
                style={{
                  width: Math.max(8, Math.round(10 * scaleFactor)),
                  height: Math.max(8, Math.round(10 * scaleFactor)),
                  borderRadius: '50%',
                  background: config.accentColor,
                  boxShadow: `0 0 12px ${config.accentColor}`,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontFamily: SANS,
                  fontSize,
                  fontWeight: 700,
                  color: config.textColor,
                  textShadow: '0 2px 12px rgba(0,0,0,0.45)',
                  lineHeight: 1.3,
                }}
              >
                {activeCue.text}
              </span>
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    case 'typewriter-mono': {
      const chars = Array.from(activeCue.text);
      const typingWindow = Math.min(cueDur * 0.72, chars.length * 0.055);
      const shownCount = Math.min(chars.length, Math.max(1, Math.floor((localSec / Math.max(0.08, typingWindow)) * chars.length + 1e-6)));
      const blinkOn = Math.floor(frame / 10) % 2 === 0;
      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div style={wrapperStyle}>
            <div
              style={{
                display: 'inline-block',
                maxWidth: '90%',
                padding: `${Math.round(12 * scaleFactor)}px ${Math.round(22 * scaleFactor)}px`,
                borderRadius: Math.round(8 * scaleFactor),
                background: `rgba(10, 12, 16, ${clamp(config.bgOpacity + 0.14).toFixed(2)})`,
                border: `1px solid ${config.accentColor}66`,
                fontFamily: `${MONO}, ${SANS}`,
                fontSize: Math.round(fontSize * 0.86),
                fontWeight: 600,
                color: config.textColor,
                lineHeight: 1.4,
                boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
              }}
            >
              <span style={{ color: config.accentColor, marginRight: 10 }}>&gt;</span>
              {chars.slice(0, shownCount).join('')}
              <span
                style={{
                  display: 'inline-block',
                  width: Math.max(3, Math.round(4 * scaleFactor)),
                  height: '0.9em',
                  marginLeft: 4,
                  verticalAlign: '-0.12em',
                  background: config.accentColor,
                  opacity: blinkOn ? 1 : 0.15,
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    case 'cinematic-sub': {
      return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          {config.position === 'bottom' && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: Math.round(height * 0.24),
                background: 'linear-gradient(transparent, rgba(0,0,0,0.72))',
                opacity: alpha,
              }}
            />
          )}
          <div style={wrapperStyle}>
            <div
              style={{
                maxWidth: '84%',
                textAlign: 'center',
                fontFamily: SANS,
                fontSize,
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: config.textColor,
                textShadow: '0 3px 18px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)',
                lineHeight: 1.42,
              }}
            >
              {activeCue.text}
            </div>
          </div>
        </AbsoluteFill>
      );
    }
  }
};
