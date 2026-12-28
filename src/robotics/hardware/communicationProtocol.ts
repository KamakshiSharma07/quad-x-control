import { EightServoAngles, GaitType, MovementCommand, RobotActionType } from '../../types/robotics';

export const PROTOCOL_VERSION = '1.0.0';

/**
 * Documented JSON WebSocket protocol between QUAD-X web dashboard and ESP32.
 * All frames are UTF-8 JSON objects carrying a `type` discriminator and `ts` ms timestamp.
 */

export interface ServoTargetPayload {
  type: 'SET_SERVOS';
  v: string;
  ts: number;
  seq: number;
  servos: EightServoAngles;
}

export interface CommandPayload {
  type: 'CMD';
  v: string;
  ts: number;
  command: MovementCommand;
  gait?: GaitType;
  action?: RobotActionType;
}

export interface EmergencyStopPayload {
  type: 'ESTOP';
  v: string;
  ts: number;
  active: boolean;
  reason?: string;
}

export interface HeartbeatPayload {
  type: 'PING';
  v: string;
  ts: number;
}

export interface CalibrationPayload {
  type: 'CALIBRATE_SERVO';
  v: string;
  ts: number;
  servoId: keyof EightServoAngles;
  zeroOffsetDeg: number;
  direction: 1 | -1;
}

export type OutboundESP32Message =
  | ServoTargetPayload
  | CommandPayload
  | EmergencyStopPayload
  | HeartbeatPayload
  | CalibrationPayload;

export interface InboundTelemetryMessage {
  type: 'TELEMETRY';
  ts?: number;
  batteryVoltage?: number;
  currentDrawAmps?: number;
  esp32TempC?: number;
  wifiRssiDbm?: number;
  uptimeSec?: number;
  servos?: Partial<EightServoAngles>;
  imu?: {
    available: boolean;
    rollDeg: number;
    pitchDeg: number;
    yawDeg: number;
    accelX?: number;
    accelY?: number;
    accelZ?: number;
  };
}

export interface InboundAckMessage {
  type: 'ACK' | 'PONG';
  ts?: number;
  seq?: number;
  ok?: boolean;
  message?: string;
}

export interface InboundEstopMessage {
  type: 'ESTOP_STATE';
  active: boolean;
  reason?: string;
}

export interface InboundErrorMessage {
  type: 'ERROR';
  code?: string;
  message: string;
}

export type InboundESP32Message =
  | InboundTelemetryMessage
  | InboundAckMessage
  | InboundEstopMessage
  | InboundErrorMessage;

export function parseInboundMessage(raw: string): InboundESP32Message | null {
  try {
    const parsed = JSON.parse(raw) as Partial<InboundESP32Message>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
      return null;
    }
    if (
      parsed.type === 'TELEMETRY' ||
      parsed.type === 'ACK' ||
      parsed.type === 'PONG' ||
      parsed.type === 'ESTOP_STATE' ||
      parsed.type === 'ERROR'
    ) {
      return parsed as InboundESP32Message;
    }
    return null;
  } catch {
    return null;
  }
}

export function createServoPacket(servos: EightServoAngles, seq: number): ServoTargetPayload {
  return {
    type: 'SET_SERVOS',
    v: PROTOCOL_VERSION,
    ts: Date.now(),
    seq,
    servos,
  };
}

export function createEstopPacket(active: boolean, reason?: string): EmergencyStopPayload {
  return {
    type: 'ESTOP',
    v: PROTOCOL_VERSION,
    ts: Date.now(),
    active,
    reason,
  };
}

export function createPingPacket(): HeartbeatPayload {
  return {
    type: 'PING',
    v: PROTOCOL_VERSION,
    ts: Date.now(),
  };
}

export const PROTOCOL_EXAMPLES = {
  setServos: JSON.stringify(
    {
      type: 'SET_SERVOS',
      v: PROTOCOL_VERSION,
      ts: 1734700000000,
      seq: 42,
      servos: {
        FL_HIP: 88.2,
        FL_KNEE: 86.4,
        FR_HIP: 91.8,
        FR_KNEE: 93.6,
        RL_HIP: 88.2,
        RL_KNEE: 86.4,
        RR_HIP: 91.8,
        RR_KNEE: 93.6,
      },
    },
    null,
    2
  ),
  telemetry: JSON.stringify(
    {
      type: 'TELEMETRY',
      batteryVoltage: 7.82,
      currentDrawAmps: 1.42,
      esp32TempC: 44.5,
      wifiRssiDbm: -56,
      uptimeSec: 128,
      servos: {
        FL_HIP: 88.2,
        FL_KNEE: 86.4,
        FR_HIP: 91.8,
        FR_KNEE: 93.6,
        RL_HIP: 88.2,
        RL_KNEE: 86.4,
        RR_HIP: 91.8,
        RR_KNEE: 93.6,
      },
      imu: {
        available: true,
        rollDeg: 0.4,
        pitchDeg: -1.1,
        yawDeg: 0.0,
        accelX: 0.02,
        accelY: 9.79,
        accelZ: -0.05,
      },
    },
    null,
    2
  ),
  estop: JSON.stringify(
    {
      type: 'ESTOP',
      v: PROTOCOL_VERSION,
      ts: 1734700000000,
      active: true,
      reason: 'Operator triggered emergency stop',
    },
    null,
    2
  ),
  ping: JSON.stringify({ type: 'PING', v: PROTOCOL_VERSION, ts: 1734700000000 }, null, 2),
};
