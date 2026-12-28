import { RobotConfig } from '../types/robotics';

const STORAGE_KEY = 'quad-x-8dof-config-v1';

export function loadStoredConfig(fallback: RobotConfig): RobotConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<RobotConfig>;
    return {
      ...fallback,
      ...parsed,
      body: { ...fallback.body, ...(parsed.body ?? {}) },
      safety: { ...fallback.safety, ...(parsed.safety ?? {}) },
      legs: {
        FL: { ...fallback.legs.FL, ...(parsed.legs?.FL ?? {}) },
        FR: { ...fallback.legs.FR, ...(parsed.legs?.FR ?? {}) },
        RL: { ...fallback.legs.RL, ...(parsed.legs?.RL ?? {}) },
        RR: { ...fallback.legs.RR, ...(parsed.legs?.RR ?? {}) },
      },
      servos: {
        FL_HIP: { ...fallback.servos.FL_HIP, ...(parsed.servos?.FL_HIP ?? {}) },
        FL_KNEE: { ...fallback.servos.FL_KNEE, ...(parsed.servos?.FL_KNEE ?? {}) },
        FR_HIP: { ...fallback.servos.FR_HIP, ...(parsed.servos?.FR_HIP ?? {}) },
        FR_KNEE: { ...fallback.servos.FR_KNEE, ...(parsed.servos?.FR_KNEE ?? {}) },
        RL_HIP: { ...fallback.servos.RL_HIP, ...(parsed.servos?.RL_HIP ?? {}) },
        RL_KNEE: { ...fallback.servos.RL_KNEE, ...(parsed.servos?.RL_KNEE ?? {}) },
        RR_HIP: { ...fallback.servos.RR_HIP, ...(parsed.servos?.RR_HIP ?? {}) },
        RR_KNEE: { ...fallback.servos.RR_KNEE, ...(parsed.servos?.RR_KNEE ?? {}) },
      },
    };
  } catch {
    return fallback;
  }
}

export function saveStoredConfig(config: RobotConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function clearStoredConfig(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
