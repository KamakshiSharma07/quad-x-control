import {
  IKResult,
  LegGeometry,
  ServoConfig,
  Vec2,
} from '../../types/robotics';
import { radToDeg } from '../../utils/math';
import { mathAngleToServoAngle } from '../hardware/servoMapper';
import { checkMathJointLimits, checkServoLimits } from '../safety/jointLimits';

const EPSILON = 1e-9;

/**
 * Genuine 2-Link Planar Inverse Kinematics engine for QUAD-X (8-DOF).
 *
 * Equations:
 *   D  = (x² + z² - L1² - L2²) / (2 × L1 × L2)
 *   q2 = atan2(±sqrt(1 - D²), D)
 *   q1 = atan2(z, x) - atan2(L2 × sin(q2), L1 + L2 × cos(q2))
 *
 * Sign convention for kneeBendDirection:
 *   'backward' -> +sqrt(1 - D²) -> positive q2 (knee points toward -x for downward leg)
 *   'forward'  -> -sqrt(1 - D²) -> negative q2 (knee points toward +x for downward leg)
 *
 * Rejects unreachable targets cleanly instead of silently clamping into invalid motion.
 */
export function solve2DOFIK(
  leg: LegGeometry,
  target: Vec2,
  hipServo: ServoConfig,
  kneeServo: ServoConfig
): IKResult {
  const { L1, L2, id, kneeBendDirection } = leg;
  const { x, z } = target;

  const minReach = Math.abs(L1 - L2);
  const maxReach = L1 + L2;
  const distSq = x * x + z * z;
  const distance = Math.sqrt(distSq);

  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    return {
      legId: id,
      valid: false,
      reachable: false,
      withinLimits: false,
      singularWarning: false,
      target,
      D: NaN,
      distance: NaN,
      minReach,
      maxReach,
      angles: null,
      servoAngles: null,
      error: `${id}: Invalid non-finite target coordinates.`,
    };
  }

  const denom = 2 * L1 * L2;
  if (denom <= EPSILON) {
    return {
      legId: id,
      valid: false,
      reachable: false,
      withinLimits: false,
      singularWarning: false,
      target,
      D: NaN,
      distance,
      minReach,
      maxReach,
      angles: null,
      servoAngles: null,
      error: `${id}: Link lengths L1 and L2 must both be > 0.`,
    };
  }

  const rawD = (distSq - L1 * L1 - L2 * L2) / denom;

  // Allow tiny floating-point tolerance right on the workspace boundary
  const boundaryTol = 1e-6;
  if (rawD < -1 - boundaryTol || rawD > 1 + boundaryTol) {
    const reason =
      distance > maxReach
        ? `Target (${x.toFixed(1)}, ${z.toFixed(1)}) mm exceeds max reach ${maxReach.toFixed(1)} mm (dist=${distance.toFixed(1)} mm).`
        : `Target (${x.toFixed(1)}, ${z.toFixed(1)}) mm is inside inner dead-zone ${minReach.toFixed(1)} mm (dist=${distance.toFixed(1)} mm).`;
    return {
      legId: id,
      valid: false,
      reachable: false,
      withinLimits: false,
      singularWarning: false,
      target,
      D: rawD,
      distance,
      minReach,
      maxReach,
      angles: null,
      servoAngles: null,
      error: `${id}: Unreachable — ${reason}`,
    };
  }

  const D = Math.max(-1, Math.min(1, rawD));
  const sinTerm = Math.sqrt(Math.max(0, 1 - D * D));
  const bendSign = kneeBendDirection === 'backward' ? 1 : -1;

  const q2Rad = Math.atan2(bendSign * sinTerm, D);
  const q1Rad = Math.atan2(z, x) - Math.atan2(L2 * Math.sin(q2Rad), L1 + L2 * Math.cos(q2Rad));

  const q1Deg = radToDeg(q1Rad);
  const q2Deg = radToDeg(q2Rad);

  const singularWarning = Math.abs(D) > 0.992;

  // Convert mathematical joint angles to actual servo command angles
  const hipServoDeg = mathAngleToServoAngle(q1Deg, hipServo);
  const kneeServoDeg = mathAngleToServoAngle(q2Deg, kneeServo);

  // Validate against configured mechanical joint limits (both math and servo space)
  const hipMathCheck = checkMathJointLimits(q1Deg, hipServo);
  const kneeMathCheck = checkMathJointLimits(q2Deg, kneeServo);
  const hipServoCheck = checkServoLimits(hipServoDeg, hipServo);
  const kneeServoCheck = checkServoLimits(kneeServoDeg, kneeServo);

  const limitErrors: string[] = [];
  if (!hipMathCheck.withinLimits) {
    limitErrors.push(`${hipServo.id} math ${q1Deg.toFixed(1)}° outside [${hipServo.minMathDeg}°, ${hipServo.maxMathDeg}°]`);
  }
  if (!kneeMathCheck.withinLimits) {
    limitErrors.push(`${kneeServo.id} math ${q2Deg.toFixed(1)}° outside [${kneeServo.minMathDeg}°, ${kneeServo.maxMathDeg}°]`);
  }
  if (!hipServoCheck.withinLimits) {
    limitErrors.push(`${hipServo.id} servo ${hipServoDeg.toFixed(1)}° outside [${hipServo.minServoDeg}°, ${hipServo.maxServoDeg}°]`);
  }
  if (!kneeServoCheck.withinLimits) {
    limitErrors.push(`${kneeServo.id} servo ${kneeServoDeg.toFixed(1)}° outside [${kneeServo.minServoDeg}°, ${kneeServo.maxServoDeg}°]`);
  }

  const withinLimits = limitErrors.length === 0;

  return {
    legId: id,
    valid: withinLimits,
    reachable: true,
    withinLimits,
    singularWarning,
    target,
    D,
    distance,
    minReach,
    maxReach,
    angles: {
      q1Rad,
      q2Rad,
      q1Deg,
      q2Deg,
    },
    servoAngles: {
      hipServoDeg,
      kneeServoDeg,
    },
    error: withinLimits ? undefined : `${id}: Limit violation — ${limitErrors.join('; ')}`,
  };
}

/**
 * Generates sampled workspace boundary points (outer arc & inner dead-zone)
 * for visualizing the 2-DOF reachable envelope in the IK diagram.
 */
export function computeWorkspaceEnvelope(leg: LegGeometry, samples = 72): {
  outer: Vec2[];
  inner: Vec2[];
} {
  const maxR = leg.L1 + leg.L2;
  const minR = Math.abs(leg.L1 - leg.L2);
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];

  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * Math.PI * 2;
    outer.push({ x: maxR * Math.cos(theta), z: maxR * Math.sin(theta) });
    if (minR > 0.5) {
      inner.push({ x: minR * Math.cos(theta), z: minR * Math.sin(theta) });
    }
  }
  return { outer, inner };
}
