import {
  EightJointAngles,
  EightServoAngles,
  LEG_IDS,
  RobotConfig,
  SERVO_IDS,
  ServoConfig,
} from '../../types/robotics';
import { clamp } from '../../utils/math';
import { getLegServoIds } from '../kinematics/robotGeometry';

/**
 * Maps a mathematical joint angle (deg, in the leg's sagittal plane)
 * to a physical servo horn command angle (deg, typically 0..180).
 *
 * Equation:
 *   servoDeg = 90 + direction * (mathAngleDeg - homeMathAngleDeg) + zeroOffsetDeg
 */
export function mathAngleToServoAngle(mathAngleDeg: number, servo: ServoConfig): number {
  return 90 + servo.direction * (mathAngleDeg - servo.homeMathAngleDeg) + servo.zeroOffsetDeg;
}

/**
 * Exact inverse: maps a physical servo angle (deg) back to the mathematical joint angle (deg).
 */
export function servoAngleToMathAngle(servoAngleDeg: number, servo: ServoConfig): number {
  return servo.homeMathAngleDeg + servo.direction * (servoAngleDeg - 90 - servo.zeroOffsetDeg);
}

/** Converts a physical servo angle (0..180°) to PWM pulse width (µs). */
export function servoAngleToPulseUs(servoAngleDeg: number, servo: ServoConfig): number {
  const clamped = clamp(servoAngleDeg, 0, 180);
  const ratio = clamped / 180;
  return Math.round(servo.minPulseUs + ratio * (servo.maxPulseUs - servo.minPulseUs));
}

/** Clamps a servo command angle to its configured mechanical limits. */
export function clampServoAngle(servoAngleDeg: number, servo: ServoConfig): number {
  return clamp(servoAngleDeg, servo.minServoDeg, servo.maxServoDeg);
}

/** Converts all 8 servo angles into 4×(q1, q2) mathematical joint angles. */
export function allServosToMathAngles(
  servos: EightServoAngles,
  config: RobotConfig
): EightJointAngles {
  const out = {} as EightJointAngles;
  for (const legId of LEG_IDS) {
    const { hipId, kneeId } = getLegServoIds(legId);
    out[legId] = {
      q1Deg: servoAngleToMathAngle(servos[hipId], config.servos[hipId]),
      q2Deg: servoAngleToMathAngle(servos[kneeId], config.servos[kneeId]),
    };
  }
  return out;
}

/** Converts all 4×(q1, q2) mathematical angles into 8 physical servo angles. */
export function allMathToServoAngles(
  math: EightJointAngles,
  config: RobotConfig
): EightServoAngles {
  const out = {} as EightServoAngles;
  for (const legId of LEG_IDS) {
    const { hipId, kneeId } = getLegServoIds(legId);
    out[hipId] = mathAngleToServoAngle(math[legId].q1Deg, config.servos[hipId]);
    out[kneeId] = mathAngleToServoAngle(math[legId].q2Deg, config.servos[kneeId]);
  }
  return out;
}

/** Sanitizes and rounds all 8 servo angles for hardware transmission. */
export function roundServoMap(servos: EightServoAngles, decimals = 1): EightServoAngles {
  const factor = Math.pow(10, decimals);
  const out = {} as EightServoAngles;
  for (const id of SERVO_IDS) {
    out[id] = Math.round(servos[id] * factor) / factor;
  }
  return out;
}
