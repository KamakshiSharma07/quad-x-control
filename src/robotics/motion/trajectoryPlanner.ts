import { EightServoAngles, SERVO_IDS } from '../../types/robotics';
import { clamp, easeInOutCubic, lerp } from '../../utils/math';

export interface ServoTransition {
  from: EightServoAngles;
  to: EightServoAngles;
  durationMs: number;
  elapsedMs: number;
  active: boolean;
}

export function createIdleTransition(current: EightServoAngles): ServoTransition {
  return {
    from: { ...current },
    to: { ...current },
    durationMs: 0,
    elapsedMs: 0,
    active: false,
  };
}

export function startServoTransition(
  from: EightServoAngles,
  to: EightServoAngles,
  durationMs: number
): ServoTransition {
  return {
    from: { ...from },
    to: { ...to },
    durationMs: Math.max(80, durationMs),
    elapsedMs: 0,
    active: true,
  };
}

export function stepServoTransition(
  transition: ServoTransition,
  dtMs: number
): { angles: EightServoAngles; completed: boolean; transition: ServoTransition } {
  if (!transition.active) {
    return {
      angles: { ...transition.to },
      completed: true,
      transition,
    };
  }

  const nextElapsed = Math.min(transition.durationMs, transition.elapsedMs + dtMs);
  const progress = clamp(nextElapsed / transition.durationMs, 0, 1);
  const eased = easeInOutCubic(progress);

  const angles = {} as EightServoAngles;
  for (const id of SERVO_IDS) {
    angles[id] = lerp(transition.from[id], transition.to[id], eased);
  }

  const completed = nextElapsed >= transition.durationMs;
  return {
    angles,
    completed,
    transition: {
      ...transition,
      elapsedMs: nextElapsed,
      active: !completed,
    },
  };
}
