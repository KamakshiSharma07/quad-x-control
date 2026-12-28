import {
  CommandValidationResult,
  EightServoAngles,
  RobotConfig,
  SERVO_IDS,
} from '../../types/robotics';
import { checkServoLimits } from './jointLimits';

/**
 * Validates an incoming 8-servo command frame before execution or ESP32 dispatch.
 * Rejects NaN, missing channels, or values violating hard mechanical limits.
 */
export function validateServoCommand(
  angles: Partial<EightServoAngles>,
  config: RobotConfig,
  emergencyStopped: boolean
): CommandValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const sanitized = {} as EightServoAngles;

  if (emergencyStopped) {
    return {
      valid: false,
      errors: ['Emergency Stop is active. Release E-Stop before issuing servo commands.'],
      warnings,
    };
  }

  for (const id of SERVO_IDS) {
    const val = angles[id];
    const cfg = config.servos[id];

    if (typeof val !== 'number' || !Number.isFinite(val)) {
      errors.push(`${id}: missing or non-finite angle (${String(val)}).`);
      continue;
    }

    if (val < 0 || val > 180) {
      errors.push(`${id}: ${val.toFixed(1)}° outside absolute servo domain [0°, 180°].`);
      continue;
    }

    const check = checkServoLimits(val, cfg);
    if (!check.withinLimits) {
      errors.push(
        `${id}: ${val.toFixed(1)}° exceeds mechanical limits [${cfg.minServoDeg}°, ${cfg.maxServoDeg}°].`
      );
      continue;
    }

    // Warn when within 4° of hard mechanical stop
    if (val <= cfg.minServoDeg + 4 || val >= cfg.maxServoDeg - 4) {
      warnings.push(`${id}: near mechanical limit (${val.toFixed(1)}°).`);
    }

    sanitized[id] = val;
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  return {
    valid: true,
    errors: [],
    warnings,
    sanitizedServos: sanitized,
  };
}
