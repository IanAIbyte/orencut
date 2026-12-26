import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ChartWallTransition, type ChartWallOptions } from '../scenes/34/ChartWall';
import { ChartCards, type ChartCardsProps } from '../scenes/35/ChartCards';
import { ChartSuite, type ChartSuiteProps } from '../scenes/36/ChartSuite';
import { VisualReference, type VisualReferenceProps } from '../scenes/37/VisualReference';
import { Carousel3D, type Carousel3DProps } from '../scenes/38/Carousel3D';
import { DeckDealFlyin, type DeckDealFlyinProps } from '../scenes/39/DeckDealFlyin';
import { MultiplaneReal, type MultiplaneRealProps } from '../scenes/40/MultiplaneReal';
import { GrazeFaceTour, type GrazeFaceTourProps } from '../scenes/41/GrazeFaceTour';
import { InkBleedReveal, type InkBleedRevealProps } from '../scenes/42/InkBleedReveal';
import { RadialRipplePhoneChips, type RadialRipplePhoneChipsProps } from '../scenes/43/RadialRipplePhoneChips';
import { RowEmbed, type RowEmbedProps } from '../scenes/44/RowEmbed';
import { GlassPillDictationTyping, type GlassPillDictationTypingProps } from '../scenes/45/GlassPillDictationTyping';
import { Fracture, type FractureProps } from '../scenes/46/Fracture';
import { ExplodedView, type ExplodedViewProps } from '../scenes/47/ExplodedView';
import { SpotlightHeroCard, type SpotlightHeroCardProps } from '../scenes/48/SpotlightHeroCard';
import { BlindsSlice, type BlindsSliceProps } from '../scenes/49/BlindsSlice';
import { Dashboard as PersuasionDataWall, type DashboardProps } from '../scenes/50/Dashboard';
import { SplitCompareSlider, type SplitCompareSliderProps } from '../scenes/51/SplitCompareSlider';

/**
 * Direct registry for standalone parameterized OrenCut components (34-51).
 * Intentionally avoids importing legacy scenes 01-10 (whose CSS @font-face
 * rules reference gitignored local public/fonts/* files during Webpack bundling).
 */
export const StandaloneOrenCutClip: React.FC<{
  componentId: string;
  props?: Record<string, unknown>;
}> = ({ componentId, props = {} }) => {
  const id = componentId.padStart(2, '0');
  switch (id) {
    case '34':
      return <ChartWallTransition {...(props as ChartWallOptions)} />;
    case '35':
      return <ChartCards showGrid {...(props as ChartCardsProps)} />;
    case '36':
      return <ChartSuite {...(props as ChartSuiteProps)} />;
    case '37':
      return <VisualReference {...(props as VisualReferenceProps)} />;
    case '38':
      return <Carousel3D {...(props as Carousel3DProps)} />;
    case '39':
      return <DeckDealFlyin {...(props as DeckDealFlyinProps)} />;
    case '40':
      return <MultiplaneReal {...(props as MultiplaneRealProps)} />;
    case '41':
      return <GrazeFaceTour {...(props as GrazeFaceTourProps)} />;
    case '42':
      return <InkBleedReveal {...(props as InkBleedRevealProps)} />;
    case '43':
      return <RadialRipplePhoneChips {...(props as RadialRipplePhoneChipsProps)} />;
    case '44':
      return <RowEmbed {...(props as RowEmbedProps)} />;
    case '45':
      return <GlassPillDictationTyping {...(props as GlassPillDictationTypingProps)} />;
    case '46':
      return <Fracture {...(props as FractureProps)} />;
    case '47':
      return <ExplodedView {...(props as ExplodedViewProps)} />;
    case '48':
      return <SpotlightHeroCard {...(props as SpotlightHeroCardProps)} />;
    case '49':
      return <BlindsSlice {...(props as BlindsSliceProps)} />;
    case '50':
      return <PersuasionDataWall {...(props as DashboardProps)} />;
    case '51':
      return <SplitCompareSlider {...(props as SplitCompareSliderProps)} />;
    default:
      return (
        <AbsoluteFill
          style={{
            background: '#111018',
            color: '#e8e5f5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'system-ui, sans-serif',
            fontSize: 36,
            fontWeight: 700,
          }}
        >
          OrenCut #{id} (use video src previews/{id}.mp4 for legacy clips 01-33)
        </AbsoluteFill>
      );
  }
};
