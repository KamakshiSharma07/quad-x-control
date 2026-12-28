import { GaitParameters } from '../../types/robotics';

/**
 * STATIC WALK:
 * Very conservative sequential lift-and-place with 4-foot double-support dwell
 * periods between every swing (duty factor = 0.80 -> 20% swing per leg).
 */
export const DEFAULT_STATIC_WALK_GAIT: GaitParameters = {
  type: 'STATIC_WALK',
  label: 'Static Walk',
  description: 'Conservative sequential lifting with 4-foot dwell overlap between every step.',
  frequencyHz: 0.55,
  stepLengthMm: 38,
  stepHeightMm: 22,
  dutyFactor: 0.8,
  phaseOffsets: {
    RL: 0.0,
    FL: 0.25,
    RR: 0.5,
    FR: 0.75,
  },
  speedMultiplier: 1.0,
};
