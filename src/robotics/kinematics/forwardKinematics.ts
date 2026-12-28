import { FKResult, LegGeometry } from '../../types/robotics';
import { degToRad } from '../../utils/math';

/**
 * 2-Link Planar Forward Kinematics in the leg's sagittal (x, z) plane.
 *
 * Coordinate convention:
 *   Hip pivot at (0, 0)
 *   +x = forward horizontal
 *   +z = upward vertical (foot is normally negative z)
 *
 * Angles:
 *   q1 = hip angle relative to +x axis (radians or degrees)
 *   q2 = knee angle relative to upper link extension (radians or degrees)
 */
export function compute2DOFFKRad(
  leg: LegGeometry,
  q1Rad: number,
  q2Rad: number
): FKResult {
  const { L1, L2, id } = leg;
  const kneeX = L1 * Math.cos(q1Rad);
  const kneeZ = L1 * Math.sin(q1Rad);

  const footX = kneeX + L2 * Math.cos(q1Rad + q2Rad);
  const footZ = kneeZ + L2 * Math.sin(q1Rad + q2Rad);

  return {
    legId: id,
    hip: { x: 0, z: 0 },
    knee: { x: kneeX, z: kneeZ },
    foot: { x: footX, z: footZ },
    L1,
    L2,
  };
}

export function compute2DOFFKDeg(
  leg: LegGeometry,
  q1Deg: number,
  q2Deg: number
): FKResult {
  return compute2DOFFKRad(leg, degToRad(q1Deg), degToRad(q2Deg));
}
