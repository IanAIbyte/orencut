import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { StandaloneOrenCutClip } from './OrenCutRegistry';
import {
  autoEditPlanSchema,
  type AutoEditPlan,
  type ColorGradeConfig,
  type EditClip,
} from './schema';
import { clamp, computeTimelineLayout, EASE, type TimelineSegment } from './beat-math';
import { ColorGrade } from './effects/ColorGrade';
import { CameraRig } from './effects/CameraRig';
import { TransitionStage } from './effects/Transitions';
import { CaptionsOverlay } from './effects/Captions';
import { BeatReactor } from './effects/BeatReactor';
import { TitleCardScene } from './effects/TitleCard';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", Inter, system-ui, sans-serif';

const resolveMedia = (src: string): string =>
  /^(?:https?:|data:|blob:)/i.test(src) ? src : staticFile(src.replace(/^\/+/, ''));

const OrenCutEmbed: React.FC<{
  componentId: string;
  props?: Record<string, unknown>;
  objectFit: 'cover' | 'contain';
}> = ({ componentId, props, objectFit }) => {
  const { width, height } = useVideoConfig();
  const id = componentId.padStart(2, '0');
  const nativeW = id === '51' ? 960 : 1920;
  const nativeH = id === '51' ? 540 : 1080;

  if (width === nativeW && height === nativeH) {
    return (
      <AbsoluteFill style={{ background: '#0b0b10' }}>
        <StandaloneOrenCutClip componentId={id} props={props} />
      </AbsoluteFill>
    );
  }

  const scale =
    objectFit === 'cover'
      ? Math.max(width / nativeW, height / nativeH)
      : Math.min(width / nativeW, height / nativeH);

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(ellipse at 50% 45%, #1d1a2c 0%, #0b0a12 80%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: nativeW,
          height: nativeH,
          position: 'relative',
          flexShrink: 0,
          transform: `scale(${scale.toFixed(5)})`,
          transformOrigin: 'center center',
          boxShadow: objectFit === 'contain' ? '0 24px 80px rgba(0,0,0,0.55)' : undefined,
        }}
      >
        <StandaloneOrenCutClip componentId={id} props={props} />
      </div>
    </AbsoluteFill>
  );
};

const ClipContent: React.FC<{
  seg: TimelineSegment;
  plan: AutoEditPlan;
}> = ({ seg, plan }) => {
  const { fps, width, height } = useVideoConfig();
  const localFrame = useCurrentFrame();
  const clip: EditClip = seg.clip;
  const isPortrait = height > width;
  const uiScale = isPortrait ? width / 1080 : width / 1920;

  let core: React.ReactNode;
  if (clip.type === 'title-card' && clip.titleCard) {
    core = <TitleCardScene config={clip.titleCard} />;
  } else if (clip.type === 'orencut' && clip.orencut) {
    core = (
      <OrenCutEmbed
        componentId={clip.orencut.componentId}
        props={clip.orencut.props}
        objectFit={clip.objectFit}
      />
    );
  } else if (clip.type === 'video' && clip.src) {
    const mediaUrl = resolveMedia(clip.src);
    const trimFrames = Math.max(0, Math.round((clip.trimStartSec ?? 0) * fps));
    core = (
      <AbsoluteFill style={{ background: '#08080d' }}>
        {clip.objectFit === 'contain' && (
          <OffthreadVideo
            src={mediaUrl}
            trimBefore={trimFrames}
            playbackRate={clip.playbackRate}
            muted
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'blur(32px) brightness(0.42)',
              transform: 'scale(1.12)',
            }}
          />
        )}
        <OffthreadVideo
          src={mediaUrl}
          trimBefore={trimFrames}
          playbackRate={clip.playbackRate}
          muted={clip.muted}
          volume={clip.muted ? 0 : clip.volume}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: clip.objectFit,
          }}
        />
      </AbsoluteFill>
    );
  } else if (clip.type === 'image' && clip.src) {
    const mediaUrl = resolveMedia(clip.src);
    core = (
      <AbsoluteFill style={{ background: '#08080d' }}>
        {clip.objectFit === 'contain' && (
          <Img
            src={mediaUrl}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'blur(32px) brightness(0.45)',
              transform: 'scale(1.12)',
            }}
          />
        )}
        <Img
          src={mediaUrl}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: clip.objectFit,
          }}
        />
      </AbsoluteFill>
    );
  } else {
    core = (
      <TitleCardScene
        config={{
          kicker: 'ORENCUT CLIP',
          title: clip.label || clip.id,
          theme: 'dark-gold',
          layout: 'center',
        }}
      />
    );
  }

  const camera = clip.camera ?? {
    type: 'static' as const,
    intensity: 0,
    focusX: 0.5,
    focusY: 0.5,
    direction: 'right' as const,
    rotationDeg: 0,
    overscan: 1,
  };

  let wrapped: React.ReactNode = (
    <CameraRig
      config={camera}
      durationFrames={seg.duration}
      globalStartFrame={seg.from}
      beatData={plan.beatData}
    >
      {core}
    </CameraRig>
  );

  // Optional per-clip color grade override (applied before global finishing)
  if (clip.colorGrade && Object.keys(clip.colorGrade).length > 0) {
    const clipGrade: ColorGradeConfig = {
      preset: clip.colorGrade.preset ?? 'neutral',
      exposure: clip.colorGrade.exposure ?? 1,
      contrast: clip.colorGrade.contrast ?? 1,
      saturation: clip.colorGrade.saturation ?? 1,
      temperature: clip.colorGrade.temperature ?? 0,
      tint: clip.colorGrade.tint ?? 0,
      fade: clip.colorGrade.fade ?? 0,
      vignette: clip.colorGrade.vignette ?? 0,
      grain: clip.colorGrade.grain ?? 0,
      letterbox: 0,
      bloom: clip.colorGrade.bloom ?? 0,
    };
    wrapped = <ColorGrade config={clipGrade}>{wrapped}</ColorGrade>;
  }

  // Optional PiP dynamic accent clip (e.g. video-shotcraft motion B-roll overlay)
  const pipEnter = clip.pipClip ? EASE.expoOut(clamp((localFrame - 10) / 14)) : 0;
  const badgeEnter = clip.overlayBadge ? EASE.expoOut(clamp((localFrame - 6) / 12)) : 0;

  return (
    <AbsoluteFill>
      {wrapped}

      {clip.overlayBadge && (
        <div
          style={{
            position: 'absolute',
            top: Math.round(28 * uiScale),
            ...(clip.overlayBadge.corner === 'top-right'
              ? { right: Math.round(32 * uiScale) }
              : { left: Math.round(32 * uiScale) }),
            padding: `${Math.round(7 * uiScale)}px ${Math.round(14 * uiScale)}px`,
            borderRadius: 999,
            background: 'rgba(11, 10, 18, 0.72)',
            border: `1px solid ${plan.branding.accentColor}66`,
            backdropFilter: 'blur(12px)',
            fontFamily: MONO,
            fontSize: Math.max(12, Math.round(14 * uiScale)),
            fontWeight: 700,
            letterSpacing: '0.12em',
            color: '#f5f4fb',
            opacity: badgeEnter,
            transform: `translateY(${((1 - badgeEnter) * -10 * uiScale).toFixed(1)}px)`,
            pointerEvents: 'none',
          }}
        >
          {clip.overlayBadge.text}
        </div>
      )}

      {clip.pipClip && (
        <div
          style={{
            position: 'absolute',
            width: `${clip.pipClip.widthPct}%`,
            aspectRatio: '16 / 9',
            ...(clip.pipClip.corner === 'top-right'
              ? { top: Math.round(78 * uiScale), right: Math.round(32 * uiScale) }
              : clip.pipClip.corner === 'bottom-left'
                ? { bottom: Math.round(188 * uiScale), left: Math.round(32 * uiScale) }
                : { bottom: Math.round(188 * uiScale), right: Math.round(32 * uiScale) }),
            borderRadius: Math.round(14 * uiScale),
            overflow: 'hidden',
            border: `2px solid ${plan.branding.accentColor}aa`,
            boxShadow: '0 20px 54px rgba(0,0,0,0.58)',
            background: '#0e0e14',
            opacity: pipEnter,
            transform: `translateY(${((1 - pipEnter) * 18 * uiScale).toFixed(1)}px) scale(${(0.92 + 0.08 * pipEnter).toFixed(3)})`,
            pointerEvents: 'none',
          }}
        >
          <OffthreadVideo
            src={resolveMedia(clip.pipClip.src)}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          {clip.pipClip.label && (
            <div
              style={{
                position: 'absolute',
                left: 8,
                bottom: 8,
                padding: '3px 8px',
                borderRadius: 6,
                background: 'rgba(10,10,16,0.78)',
                color: '#f4f2fc',
                fontFamily: `${MONO}, ${SANS}`,
                fontSize: Math.max(10, Math.round(12 * uiScale)),
                fontWeight: 600,
              }}
            >
              {clip.pipClip.label}
            </div>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const AutoEditFilm: React.FC<AutoEditPlan> = (rawPlan) => {
  const plan = autoEditPlanSchema.parse(rawPlan);
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { segments, totalDurationInFrames } = computeTimelineLayout(plan.clips);

  // Locate active transition window or single active clip at current frame
  let activeOverlap: { prev: TimelineSegment; curr: TimelineSegment; progress: number } | null = null;
  for (let i = 1; i < segments.length; i++) {
    const curr = segments[i];
    if (curr.transitionInFrames > 0 && frame >= curr.from && frame < curr.from + curr.transitionInFrames) {
      activeOverlap = {
        prev: segments[i - 1],
        curr,
        progress: (frame - curr.from) / Math.max(1, curr.transitionInFrames),
      };
      break;
    }
  }

  let visualLayer: React.ReactNode = null;
  if (activeOverlap) {
    const { prev, curr, progress } = activeOverlap;
    const trConfig = curr.clip.transitionIn ?? {
      type: 'cross-dissolve' as const,
      durationFrames: curr.transitionInFrames,
      direction: 'left' as const,
      intensity: 1,
      accentColor: plan.branding.accentColor,
      slices: 10,
    };
    visualLayer = (
      <TransitionStage
        config={trConfig}
        progress={progress}
        outgoing={
          <Sequence from={prev.from} durationInFrames={prev.duration} layout="none">
            <ClipContent seg={prev} plan={plan} />
          </Sequence>
        }
        incoming={
          <Sequence from={curr.from} durationInFrames={curr.duration} layout="none">
            <ClipContent seg={curr} plan={plan} />
          </Sequence>
        }
      />
    );
  } else {
    const activeSeg =
      segments.find((s) => frame >= s.from && frame < s.to) ?? segments[segments.length - 1];
    if (activeSeg) {
      visualLayer = (
        <Sequence from={activeSeg.from} durationInFrames={activeSeg.duration} layout="none">
          <ClipContent seg={activeSeg} plan={plan} />
        </Sequence>
      );
    }
  }

  const progressPct = clamp(frame / Math.max(1, totalDurationInFrames - 1)) * 100;
  const isPortrait = height > width;
  const uiScale = isPortrait ? width / 1080 : width / 1920;
  const fadeInFrames = Math.max(1, Math.round(plan.audio.fadeInSec * fps));
  const fadeOutFrames = Math.max(1, Math.round(plan.audio.fadeOutSec * fps));

  return (
    <AbsoluteFill style={{ background: '#07070b' }}>
      {/* Visual pipeline: Clips & Transitions -> Beat-Sync Reactor -> Global Color Grade */}
      <ColorGrade config={plan.colorGrade}>
        <BeatReactor config={plan.beatSync} beatData={plan.beatData}>
          {visualLayer}
        </BeatReactor>
      </ColorGrade>

      {/* Parameterized Captions */}
      <CaptionsOverlay config={plan.captions} />

      {/* Subtle corner watermark */}
      {plan.branding.watermark && (
        <div
          style={{
            position: 'absolute',
            bottom: Math.round(22 * uiScale),
            right: Math.round(28 * uiScale),
            zIndex: 65,
            fontFamily: MONO,
            fontSize: Math.max(11, Math.round(13 * uiScale)),
            fontWeight: 700,
            letterSpacing: '0.18em',
            color: 'rgba(255,255,255,0.44)',
            textShadow: '0 1px 6px rgba(0,0,0,0.65)',
            pointerEvents: 'none',
          }}
        >
          {plan.branding.watermark}
        </div>
      )}

      {/* Sleek bottom playback progress hairline */}
      {plan.branding.showProgressBar && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(3, Math.round(4 * uiScale)),
            background: 'rgba(255,255,255,0.12)',
            zIndex: 75,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: `${progressPct.toFixed(2)}%`,
              height: '100%',
              background: plan.branding.accentColor,
              boxShadow: `0 0 12px ${plan.branding.accentColor}`,
            }}
          />
        </div>
      )}

      {/* Audio pipeline: BGM (with fade-in/out + voiceover ducking) + Voiceover + SFX */}
      {plan.audio.bgmSrc && (
        <Audio
          src={resolveMedia(plan.audio.bgmSrc)}
          trimBefore={Math.round(plan.audio.bgmStartSec * fps)}
          loop
          volume={(f) => {
            const inGain = clamp(f / fadeInFrames);
            const outGain = clamp((totalDurationInFrames - f) / fadeOutFrames);
            const duck = plan.audio.voiceoverSrc ? plan.audio.duckingFactor : 1;
            return plan.audio.bgmVolume * inGain * outGain * duck;
          }}
        />
      )}

      {plan.audio.voiceoverSrc && (
        <Audio
          src={resolveMedia(plan.audio.voiceoverSrc)}
          volume={plan.audio.voiceoverVolume}
        />
      )}

      {plan.audio.sfxEnabled &&
        plan.audio.sfxCues.map((cue, idx) => (
          <Sequence
            key={`${cue.fromFrame}-${idx}`}
            from={Math.max(0, Math.min(totalDurationInFrames - 2, cue.fromFrame))}
            durationInFrames={cue.durationFrames ?? 48}
            layout="none"
          >
            <Audio
              src={resolveMedia(cue.src)}
              volume={clamp(cue.volume * plan.audio.sfxVolume, 0, 1.5)}
            />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
