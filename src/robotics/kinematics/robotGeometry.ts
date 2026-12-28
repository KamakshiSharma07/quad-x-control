import { LegGeometry, RobotConfig, ServoConfig, ServoId } from '../../types/robotics';

/**
 * Default mechanical & electrical configuration for QUAD-X (8-DOF).
 * All parameters are fully configurable at runtime and persisted locally
 * because actual physical servo mounting directions and link lengths
 * will be calibrated once hardware is assembled.
 *
 * Coordinate convention (Robot body frame):
 *   +X = Forward (nose)
 *   +Y = Up
 *   +Z = Right side of chassis
 *
 * Per-leg 2-DOF sagittal plane (origin at hip joint):
 *   x = horizontal displacement (+x = forward)
 *   z = vertical displacement (+z = upward, standing foot is negative e.g. -135 mm)
 */
export const DEFAULT_LEGS: Record<'FL' | 'FR' | 'RL' | 'RR', LegGeometry> = {
  FL: {
    id: 'FL',
    label: 'Front Left',
    side: 'LEFT',
    position: 'FRONT',
    L1: 90,
    L2: 95,
    hipMount: { x: 88, y: 0, z: -64 },
    kneeBendDirection: 'backward',
    homeFootX: 0,
  },
  FR: {
    id: 'FR',
    label: 'Front Right',
    side: 'RIGHT',
    position: 'FRONT',
    L1: 90,
    L2: 95,
    hipMount: { x: 88, y: 0, z: 64 },
    kneeBendDirection: 'backward',
    homeFootX: 0,
  },
  RL: {
    id: 'RL',
    label: 'Rear Left',
    side: 'LEFT',
    position: 'REAR',
    L1: 90,
    L2: 95,
    hipMount: { x: -88, y: 0, z: -64 },
    kneeBendDirection: 'backward',
    homeFootX: 0,
  },
  RR: {
    id: 'RR',
    label: 'Rear Right',
    side: 'RIGHT',
    position: 'REAR',
    L1: 90,
    L2: 95,
    hipMount: { x: -88, y: 0, z: 64 },
    kneeBendDirection: 'backward',
    homeFootX: 0,
  },
};

/**
 * Default 8-servo mapping reflecting mirrored LEFT (+1) vs RIGHT (-1) chassis mounting.
 *
 * Home math angles chosen so neutral standing pose (~q1=-132°, q2=+85°) lands near servo center:
 *   servoDeg = 90 + direction * (mathAngleDeg - homeMathAngleDeg) + zeroOffsetDeg
 */
export const DEFAULT_SERVOS: Record<ServoId, ServoConfig> = {
  FL_HIP: {
    id: 'FL_HIP',
    legId: 'FL',
    jointType: 'HIP',
    label: 'FL Hip',
    channel: 13,
    direction: 1,
    zeroOffsetDeg: 0,
    homeMathAngleDeg: -130,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -175,
    maxMathDeg: -25,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  FL_KNEE: {
    id: 'FL_KNEE',
    legId: 'FL',
    jointType: 'KNEE',
    label: 'FL Knee',
    channel: 12,
    direction: 1,
    zeroOffsetDeg: 0,
    homeMathAngleDeg: 85,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -145,
    maxMathDeg: 145,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  FR_HIP: {
    id: 'FR_HIP',
    legId: 'FR',
    jointType: 'HIP',
    label: 'FR Hip',
    channel: 14,
    direction: -1, // Mirrored mount on right side
    zeroOffsetDeg: 0,
    homeMathAngleDeg: -130,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -175,
    maxMathDeg: -25,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  FR_KNEE: {
    id: 'FR_KNEE',
    legId: 'FR',
    jointType: 'KNEE',
    label: 'FR Knee',
    channel: 27,
    direction: -1, // Mirrored mount on right side
    zeroOffsetDeg: 0,
    homeMathAngleDeg: 85,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -145,
    maxMathDeg: 145,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  RL_HIP: {
    id: 'RL_HIP',
    legId: 'RL',
    jointType: 'HIP',
    label: 'RL Hip',
    channel: 26,
    direction: 1,
    zeroOffsetDeg: 0,
    homeMathAngleDeg: -130,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -175,
    maxMathDeg: -25,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  RL_KNEE: {
    id: 'RL_KNEE',
    legId: 'RL',
    jointType: 'KNEE',
    label: 'RL Knee',
    channel: 25,
    direction: 1,
    zeroOffsetDeg: 0,
    homeMathAngleDeg: 85,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -145,
    maxMathDeg: 145,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  RR_HIP: {
    id: 'RR_HIP',
    legId: 'RR',
    jointType: 'HIP',
    label: 'RR Hip',
    channel: 33,
    direction: -1, // Mirrored mount on right side
    zeroOffsetDeg: 0,
    homeMathAngleDeg: -130,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -175,
    maxMathDeg: -25,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
  RR_KNEE: {
    id: 'RR_KNEE',
    legId: 'RR',
    jointType: 'KNEE',
    label: 'RR Knee',
    channel: 32,
    direction: -1, // Mirrored mount on right side
    zeroOffsetDeg: 0,
    homeMathAngleDeg: 85,
    minServoDeg: 10,
    maxServoDeg: 170,
    minMathDeg: -145,
    maxMathDeg: 145,
    minPulseUs: 500,
    maxPulseUs: 2500,
  },
};

export const DEFAULT_ROBOT_CONFIG: RobotConfig = {
  name: 'QUAD-X Mk1',
  body: {
    length: 204,
    width: 112,
    height: 46,
    defaultStandHeight: 132,
    minStandHeight: 62,
    maxStandHeight: 172,
  },
  legs: DEFAULT_LEGS,
  servos: DEFAULT_SERVOS,
  safety: {
    maxServoSpeedDegPerSec: 260,
    heartbeatIntervalMs: 1000,
    wsTimeoutMs: 3500,
    batteryLowVoltage: 6.8,
    batteryNominalVoltage: 7.4,
    batteryFullVoltage: 8.4,
    requireHardwareConfirm: true,
  },
  wsEndpoint: 'ws://192.168.4.1:81',
  transitionDurationMs: 650,
};

export function getLegServoIds(legId: 'FL' | 'FR' | 'RL' | 'RR'): {
  hipId: ServoId;
  kneeId: ServoId;
} {
  return {
    hipId: `${legId}_HIP` as ServoId,
    kneeId: `${legId}_KNEE` as ServoId,
  };
}

export function getLegReachLimits(leg: LegGeometry): { minReach: number; maxReach: number } {
  const minReach = Math.abs(leg.L1 - leg.L2) + 0.5;
  const maxReach = leg.L1 + leg.L2 - 0.5;
  return { minReach, maxReach };
}

export function cloneRobotConfig(config: RobotConfig): RobotConfig {
  return JSON.parse(JSON.stringify(config)) as RobotConfig;
}
