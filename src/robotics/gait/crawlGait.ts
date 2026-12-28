import { GaitParameters } from '../../types/robotics';

/**
 * CRAWL GAIT:
 * Strictly 1 leg in swing while 3 remain on the ground in support.
 * Duty factor = 0.75 (75% stance, 25% swing).
 * Sequence: FL -> RR -> FR -> RL (maximizes static support polygon stability).
 */
export const DEFAULT_CRAWL_GAIT: GaitParameters = {
  type: 'CRAWL',
  label: 'Crawl Gait',
  description: 'One leg swings at a time while three remain grounded. High static stability for slow movement.',
  frequencyHz: 0.75,
  stepLengthMm: 46,
  stepHeightMm: 26,
  dutyFactor: 0.75,
  phaseOffsets: {
    FL: 0.0,
    RR: 0.25,
    FR: 0.5,
    RL: 0.75,
  },
  speedMultiplier: 1.0,
};
