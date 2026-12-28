import { ServoConfig } from '../../types/robotics';
import { clamp } from '../../utils/math';

export interface LimitCheckResult {
  withinLimits: boolean;
  clampedValue: number;
  deltaFromLimit: number;
}

export function checkServoLimits(angleDeg: number, servo: ServoConfig): LimitCheckResult {
  if (!Number.isFinite(angleDeg)) {
    return {
      withinLimits: false,
      clampedValue: clamp(90 + servo.zeroOffsetDeg, servo.minServoDeg, servo.maxServoDeg),
      deltaFromLimit: NaN,
    };
  }
  const clampedValue = clamp(angleDeg, servo.minServoDeg, servo.maxServoDeg);
  const withinLimits = Math.abs(clampedValue - angleDeg) < 1e-4;
  return {
    withinLimits,
    clampedValue,
    deltaFromLimit: angleDeg - clampedValue,
  };
}

export function checkMathJointLimits(mathDeg: number, servo: ServoConfig): LimitCheckResult {
  if (!Number.isFinite(mathDeg)) {
    return {
      withinLimits: false,
      clampedValue: servo.homeMathAngleDeg,
      deltaFromLimit: NaN,
    };
  }
  const clampedValue = clamp(mathDeg, servo.minMathDeg, servo.maxMathDeg);
  const withinLimits = Math.abs(clampedValue - mathDeg) < 1e-4;
  return {
    withinLimits,
    clampedValue,
    deltaFromLimit: mathDeg - clampedValue,
  };
}

/**
 * Rate-limits servo angle step according to max allowed angular velocity (deg/s).
 */
export function applySpeedLimit(
  currentDeg: number,
  targetDeg: number,
  maxSpeedDegPerSec: number,
  dtSec: number
): number {
  const maxStep = Math.max(0.01, maxSpeedDegPerSec * dtSec);
  const diff = targetDeg - currentDeg;
  if (Math.abs(diff) <= maxStep) return targetDeg;
  return currentDeg + Math.sign(diff) * maxStep;
}
