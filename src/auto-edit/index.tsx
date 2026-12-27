import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { AutoEditFilm } from './AutoEditFilm';
import { autoEditPlanSchema, type AutoEditPlan } from './schema';
import { computeTimelineLayout } from './beat-math';
import { createDefaultShowcasePlan } from './presets';

const default16x9 = createDefaultShowcasePlan(1920, 1080);
const default9x16 = createDefaultShowcasePlan(1080, 1920);

const calcMeta = ({ props }: { props: AutoEditPlan }) => {
  const parsed = autoEditPlanSchema.parse(props);
  const { totalDurationInFrames } = computeTimelineLayout(parsed.clips);
  return {
    durationInFrames: totalDurationInFrames,
    fps: parsed.fps,
    width: parsed.width,
    height: parsed.height,
  };
};

export const AutoEditRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AutoEditFilm"
        component={AutoEditFilm}
        schema={autoEditPlanSchema}
        defaultProps={default16x9}
        calculateMetadata={calcMeta}
      />
      <Composition
        id="AutoEditPortrait"
        component={AutoEditFilm}
        schema={autoEditPlanSchema}
        defaultProps={default9x16}
        calculateMetadata={calcMeta}
      />
    </>
  );
};

registerRoot(AutoEditRoot);
