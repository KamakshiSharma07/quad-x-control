import {
  BodyPoseOffsets,
  EightServoAngles,
  LEG_IDS,
  LegId,
  RobotActionType,
  RobotConfig,
  Vec2,
} from '../../types/robotics';
import { clamp } from '../../utils/math';
import { solve2DOFIK } from '../kinematics/inverseKinematics';
import { getLegServoIds } from '../kinematics/robotGeometry';

export interface ActionPoseTarget {
  footTargets: Record<LegId, Vec2>;
  bodyOffsets: BodyPoseOffsets;
  durationMs: number;
  label: string;
}

/**
 * Computes exact foot targets (in each leg's 2-DOF sagittal plane) for discrete actions.
 * Every posture goes through the genuine 2-link IK engine before moving any servo.
 */
export function getActionPoseTargets(
  action: RobotActionType,
  config: RobotConfig
): ActionPoseTarget {
  const standZ = -config.body.defaultStandHeight;
  const minSafeZ = -Math.max(config.body.minStandHeight, Math.abs(config.legs.FL.L1 - config.legs.FL.L2) + 46);
  const maxSafeZ = -Math.min(config.body.maxStandHeight, config.legs.FL.L1 + config.legs.FL.L2 - 14);
  const sitFrontZ = clamp(standZ - 12, maxSafeZ, minSafeZ);
  const sitRearZ = clamp(standZ + 56, maxSafeZ, minSafeZ);
  const lieZ = clamp(-Math.max(70, config.body.minStandHeight + 8), maxSafeZ, minSafeZ);

  const standFeet = (): Record<LegId, Vec2> => ({
    FL: { x: config.legs.FL.homeFootX, z: standZ },
    FR: { x: config.legs.FR.homeFootX, z: standZ },
    RL: { x: config.legs.RL.homeFootX, z: standZ },
    RR: { x: config.legs.RR.homeFootX, z: standZ },
  });

  switch (action) {
    case 'SIT':
      return {
        label: 'Sit',
        durationMs: Math.max(config.transitionDurationMs, 750),
        bodyOffsets: { heightDeltaMm: 0, shiftXMm: -10, pitchDeg: 18 },
        footTargets: {
          FL: { x: 18, z: sitFrontZ },
          FR: { x: 18, z: sitFrontZ },
          RL: { x: -4, z: sitRearZ },
          RR: { x: -4, z: sitRearZ },
        },
      };

    case 'LIE_DOWN':
      return {
        label: 'Lie Down',
        durationMs: Math.max(config.transitionDurationMs, 900),
        bodyOffsets: { heightDeltaMm: standZ - lieZ, shiftXMm: 0, pitchDeg: 0 },
        footTargets: {
          FL: { x: 24, z: lieZ },
          FR: { x: 24, z: lieZ },
          RL: { x: 14, z: lieZ },
          RR: { x: 14, z: lieZ },
        },
      };

    case 'STAND_UP':
      return {
        label: 'Stand Up',
        durationMs: Math.max(config.transitionDurationMs, 850),
        bodyOffsets: { heightDeltaMm: 0, shiftXMm: 0, pitchDeg: 0 },
        footTargets: standFeet(),
      };

    case 'RESET':
      return {
        label: 'Reset Position',
        durationMs: Math.max(config.transitionDurationMs, 700),
        bodyOffsets: { heightDeltaMm: 0, shiftXMm: 0, pitchDeg: 0 },
        footTargets: standFeet(),
      };

    case 'STAND':
    case 'STOP':
    case 'WALK':
    case 'TROT':
    case 'TURN_LEFT':
    case 'TURN_RIGHT':
    default:
      return {
        label: action,
        durationMs: config.transitionDurationMs,
        bodyOffsets: { heightDeltaMm: 0, shiftXMm: 0, pitchDeg: 0 },
        footTargets: standFeet(),
      };
  }
}

/**
 * Solves IK for all 4 legs in a target pose and returns either the validated 8 servo angles
 * or descriptive error strings if any target is unreachable or hits mechanical limits.
 */
export function solvePoseToServos(
  footTargets: Record<LegId, Vec2>,
  config: RobotConfig
): { valid: boolean; servos: EightServoAngles | null; errors: string[] } {
  const servos = {} as Partial<EightServoAngles>;
  const errors: string[] = [];

  for (const legId of LEG_IDS) {
    const leg = config.legs[legId];
    const { hipId, kneeId } = getLegServoIds(legId);
    const ik = solve2DOFIK(leg, footTargets[legId], config.servos[hipId], config.servos[kneeId]);
    if (!ik.valid || !ik.servoAngles) {
      errors.push(ik.error ?? `${legId}: IK solution invalid.`);
    } else {
      servos[hipId] = ik.servoAngles.hipServoDeg;
      servos[kneeId] = ik.servoAngles.kneeServoDeg;
    }
  }

  if (errors.length > 0) {
    return { valid: false, servos: null, errors };
  }

  return { valid: true, servos: servos as EightServoAngles, errors: [] };
}
