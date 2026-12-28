import { GaitParameters } from '../../types/robotics';

/**
 * PACE GAIT:
 * Lateral pairs move together: (FL + RL) alternating with (FR + RR).
 * Duty factor = 0.52 (slight overlap for gentler weight transfer).
 */
export const DEFAULT_PACE_GAIT: GaitParameters = {
  type: 'PACE',
  label: 'Pace Gait',
  description: 'Left-side legs (FL+RL) and right-side legs (FR+RR) alternate synchronously.',
  frequencyHz: 1.2,
  stepLengthMm: 44,
  stepHeightMm: 24,
  dutyFactor: 0.52,
  phaseOffsets: {
    FL: 0.0,
    RL: 0.0,
    FR: 0.5,
    RR: 0.5,
  },
  speedMultiplier: 1.0,
};
