import { EmergencyStopState } from '../../types/robotics';

export function createInitialEmergencyStop(): EmergencyStopState {
  return {
    active: false,
    reason: null,
    triggeredAt: null,
    source: null,
  };
}

export function triggerEmergencyStop(
  reason: string,
  source: NonNullable<EmergencyStopState['source']>
): EmergencyStopState {
  return {
    active: true,
    reason,
    triggeredAt: Date.now(),
    source,
  };
}

export function resetEmergencyStop(): EmergencyStopState {
  return createInitialEmergencyStop();
}
