import { GaitParameters } from '../../types/robotics';

/**
 * TROT GAIT:
 * Diagonal pairs move synchronously: (FL + RR) alternating with (FR + RL).
 * Duty factor = 0.50 (50% stance, 50% swing).
 * Faster locomotion when chassis CG stays balanced over the support diagonal.
 */
export const DEFAULT_TROT_GAIT: GaitParameters = {
  type: 'TROT',
  label: 'Trot Gait',
  description: 'Diagonal pairs move together (FL+RR and FR+RL). Faster cadence for level terrain.',
  frequencyHz: 1.45,
  stepLengthMm: 54,
  stepHeightMm: 28,
  dutyFactor: 0.5,
  phaseOffsets: {
    FL: 0.0,
    RR: 0.0,
    FR: 0.5,
    RL: 0.5,
  },
  speedMultiplier: 1.0,
};
