import {
  BodyPoseOffsets,
  GaitParameters,
  GaitType,
  LEG_IDS,
  LegId,
  LegPhaseState,
  MovementCommand,
  RobotConfig,
  Vec2,
} from '../../types/robotics';
import { clamp, degToRad, wrapPhase } from '../../utils/math';
import { DEFAULT_CRAWL_GAIT } from './crawlGait';
import { DEFAULT_PACE_GAIT } from './paceGait';
import { DEFAULT_STATIC_WALK_GAIT } from './staticWalk';
import { DEFAULT_TROT_GAIT } from './trotGait';

export function createDefaultGaitConfigs(): Record<GaitType, GaitParameters> {
  return {
    CRAWL: { ...DEFAULT_CRAWL_GAIT, phaseOffsets: { ...DEFAULT_CRAWL_GAIT.phaseOffsets } },
    TROT: { ...DEFAULT_TROT_GAIT, phaseOffsets: { ...DEFAULT_TROT_GAIT.phaseOffsets } },
    PACE: { ...DEFAULT_PACE_GAIT, phaseOffsets: { ...DEFAULT_PACE_GAIT.phaseOffsets } },
    STATIC_WALK: {
      ...DEFAULT_STATIC_WALK_GAIT,
      phaseOffsets: { ...DEFAULT_STATIC_WALK_GAIT.phaseOffsets },
    },
  };
}

/**
 * Computes the neutral stance foot coordinate (x, z) in a leg's sagittal plane
 * incorporating body height, fore-aft body shift, and body pitch tilt.
 */
export function computeStanceFootPosition(
  legId: LegId,
  config: RobotConfig,
  bodyOffsets: BodyPoseOffsets
): Vec2 {
  const leg = config.legs[legId];
  const baseZ = -(config.body.defaultStandHeight + bodyOffsets.heightDeltaMm);
  // Differential height for body pitch (positive pitchDeg = nose up -> front legs extend further down)
  const pitchOffsetZ = Math.tan(degToRad(clamp(bodyOffsets.pitchDeg, -18, 18))) * leg.hipMount.x;
  // Positive body shiftX moves body forward relative to planted feet -> feet shift backward (-x)
  const footX = leg.homeFootX - bodyOffsets.shiftXMm;
  const footZ = baseZ - pitchOffsetZ;
  return { x: footX, z: footZ };
}

/**
 * Computes smooth sagittal-plane (x, z) foot trajectory for one leg at normalized phase [0, 1).
 * Swing occurs over [0, swingFraction), stance occurs over [swingFraction, 1).
 *
 * Differential stride scale (left vs right) provides skid-steer turning on an 8-DOF
 * quadruped without requiring an unimplemented lateral hip abduction joint.
 */
export function computeLegPhaseTarget(
  legId: LegId,
  globalPhase: number,
  gait: GaitParameters,
  strideScale: number,
  config: RobotConfig,
  bodyOffsets: BodyPoseOffsets
): LegPhaseState {
  const duty = clamp(gait.dutyFactor, 0.25, 0.92);
  const swingFraction = 1 - duty;
  const legPhase = wrapPhase(globalPhase + gait.phaseOffsets[legId]);
  const neutral = computeStanceFootPosition(legId, config, bodyOffsets);

  const effectiveStepLen = gait.stepLengthMm * strideScale;
  const absScale = Math.min(1, Math.abs(strideScale));
  const effectiveStepHeight = absScale > 0.02 ? gait.stepHeightMm * Math.max(0.45, absScale) : 0;

  if (Math.abs(effectiveStepLen) < 0.1 && effectiveStepHeight < 0.1) {
    return {
      legId,
      phase: legPhase,
      isSwing: false,
      subPhase: 0,
      footTarget: neutral,
    };
  }

  if (legPhase < swingFraction) {
    // SWING PHASE: smooth cycloidal/cosine advance + half-sine clearance lift
    const u = clamp(legPhase / Math.max(1e-4, swingFraction), 0, 1);
    const x = neutral.x - (effectiveStepLen / 2) * Math.cos(Math.PI * u);
    const z = neutral.z + effectiveStepHeight * Math.sin(Math.PI * u);
    return {
      legId,
      phase: legPhase,
      isSwing: true,
      subPhase: u,
      footTarget: { x, z },
    };
  }

  // STANCE PHASE: foot planted on ground, sweeping backward relative to hip
  const u = clamp((legPhase - swingFraction) / Math.max(1e-4, duty), 0, 1);
  const x = neutral.x + (effectiveStepLen / 2) * (1 - 2 * u);
  const z = neutral.z;
  return {
    legId,
    phase: legPhase,
    isSwing: false,
    subPhase: u,
    footTarget: { x, z },
  };
}

/**
 * Returns differential left/right stride multipliers for the given command.
 * Strictly within each leg's 2-DOF sagittal movement plane (no lateral hip roll).
 */
export function getStrideScales(command: MovementCommand): { left: number; right: number } {
  switch (command) {
    case 'FORWARD':
      return { left: 1.0, right: 1.0 };
    case 'BACKWARD':
      return { left: -1.0, right: -1.0 };
    case 'TURN_LEFT':
      // Differential skid-steer: right side pushes forward, left side reverses
      return { left: -0.65, right: 0.95 };
    case 'TURN_RIGHT':
      return { left: 0.95, right: -0.65 };
    case 'IDLE':
    case 'STOP':
    default:
      return { left: 0, right: 0 };
  }
}

/** Computes all four leg phase states for the current global phase. */
export function scheduleAllLegs(
  globalPhase: number,
  gait: GaitParameters,
  command: MovementCommand,
  config: RobotConfig,
  bodyOffsets: BodyPoseOffsets
): Record<LegId, LegPhaseState> {
  const { left, right } = getStrideScales(command);
  const out = {} as Record<LegId, LegPhaseState>;
  for (const legId of LEG_IDS) {
    const scale = config.legs[legId].side === 'LEFT' ? left : right;
    out[legId] = computeLegPhaseTarget(legId, globalPhase, gait, scale, config, bodyOffsets);
  }
  return out;
}
