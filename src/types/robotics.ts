// Strictly 8-DOF (4 legs × 2 joints: HIP + KNEE) quadruped types.
// No hip roll / abduction joint exists in this hardware architecture.

export type LegId = 'FL' | 'FR' | 'RL' | 'RR';
export type JointType = 'HIP' | 'KNEE';

export type ServoId =
  | 'FL_HIP'
  | 'FL_KNEE'
  | 'FR_HIP'
  | 'FR_KNEE'
  | 'RL_HIP'
  | 'RL_KNEE'
  | 'RR_HIP'
  | 'RR_KNEE';

export const LEG_IDS: readonly LegId[] = ['FL', 'FR', 'RL', 'RR'] as const;

export const SERVO_IDS: readonly ServoId[] = [
  'FL_HIP',
  'FL_KNEE',
  'FR_HIP',
  'FR_KNEE',
  'RL_HIP',
  'RL_KNEE',
  'RR_HIP',
  'RR_KNEE',
] as const;

export type LegSide = 'LEFT' | 'RIGHT';
export type LegPosition = 'FRONT' | 'REAR';

/**
 * Knee bend orientation in the leg's sagittal (x, z) plane.
 * 'backward': q2 = +acos(D) -> knee points toward -x (rearward, like Spot/hind leg).
 * 'forward':  q2 = -acos(D) -> knee points toward +x (forward).
 */
export type KneeBendDirection = 'backward' | 'forward';

export type OperatingMode = 'SIMULATION' | 'HARDWARE';

export type GaitType = 'CRAWL' | 'TROT' | 'PACE' | 'STATIC_WALK';

export type RobotActionType =
  | 'STAND'
  | 'SIT'
  | 'LIE_DOWN'
  | 'STAND_UP'
  | 'WALK'
  | 'TROT'
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'STOP'
  | 'RESET';

export type MovementCommand =
  | 'IDLE'
  | 'FORWARD'
  | 'BACKWARD'
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'STOP';

export type ConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export interface Vec2 {
  /** Horizontal displacement relative to hip joint (mm). +x = forward. */
  x: number;
  /** Vertical displacement relative to hip joint (mm). +z = upward, negative = below hip. */
  z: number;
}

export interface Vec3 {
  /** +X forward (mm) */
  x: number;
  /** +Y upward (mm) */
  y: number;
  /** +Z right side of robot (mm) */
  z: number;
}

export interface ServoConfig {
  id: ServoId;
  legId: LegId;
  jointType: JointType;
  label: string;
  /** ESP32 GPIO pin or PCA9685 channel index */
  channel: number;
  /** Servo mounting polarity: +1 normal, -1 inverted (mirrored chassis mount) */
  direction: 1 | -1;
  /** Software zero trim offset in degrees (added to servo output) */
  zeroOffsetDeg: number;
  /**
   * Mathematical joint angle (deg) that corresponds to 90° mechanical center of the servo horn.
   * Formula: servoDeg = 90 + direction * (mathAngleDeg - homeMathAngleDeg) + zeroOffsetDeg
   */
  homeMathAngleDeg: number;
  /** Mechanical hard limit minimum in servo space (deg, e.g., 0..180) */
  minServoDeg: number;
  /** Mechanical hard limit maximum in servo space (deg, e.g., 0..180) */
  maxServoDeg: number;
  /** Minimum allowable mathematical joint angle (deg) */
  minMathDeg: number;
  /** Maximum allowable mathematical joint angle (deg) */
  maxMathDeg: number;
  /** Minimum PWM pulse width (microseconds) for calibration docs */
  minPulseUs: number;
  /** Maximum PWM pulse width (microseconds) for calibration docs */
  maxPulseUs: number;
}

export interface LegGeometry {
  id: LegId;
  label: string;
  side: LegSide;
  position: LegPosition;
  /** Upper leg link length L1 (hip pivot to knee pivot) in mm */
  L1: number;
  /** Lower leg link length L2 (knee pivot to foot tip) in mm */
  L2: number;
  /** Hip pivot offset from robot body center (mm, +X fwd, +Y up, +Z right) */
  hipMount: Vec3;
  /** Knee bend configuration ('backward' = +acos(D), 'forward' = -acos(D)) */
  kneeBendDirection: KneeBendDirection;
  /** Default neutral foot horizontal offset relative to hip (mm) */
  homeFootX: number;
}

export interface BodyGeometry {
  /** Chassis length along X (mm) */
  length: number;
  /** Chassis width along Z (mm) */
  width: number;
  /** Chassis height along Y (mm) */
  height: number;
  /** Default standing height from hip pivot to ground (mm) */
  defaultStandHeight: number;
  /** Minimum safe standing height (mm) */
  minStandHeight: number;
  /** Maximum safe standing height (mm) */
  maxStandHeight: number;
}

export interface RobotConfig {
  name: string;
  body: BodyGeometry;
  legs: Record<LegId, LegGeometry>;
  servos: Record<ServoId, ServoConfig>;
  safety: SafetyConfig;
  wsEndpoint: string;
  transitionDurationMs: number;
}

export interface SafetyConfig {
  /** Maximum allowed servo angular velocity (deg/s) */
  maxServoSpeedDegPerSec: number;
  /** Heartbeat interval for ESP32 keepalive (ms) */
  heartbeatIntervalMs: number;
  /** WebSocket response timeout before flagging stale link (ms) */
  wsTimeoutMs: number;
  /** Low battery warning threshold (V) for 2S LiPo (or configurable pack) */
  batteryLowVoltage: number;
  /** Nominal pack voltage (V) */
  batteryNominalVoltage: number;
  /** Full pack voltage (V) */
  batteryFullVoltage: number;
  /** Require explicit confirmation to engage HARDWARE mode */
  requireHardwareConfirm: boolean;
}

export interface JointAngles2DOF {
  /** Hip angle q1 in radians (relative to +x forward axis in leg plane) */
  q1Rad: number;
  /** Knee angle q2 in radians (relative to upper link extension) */
  q2Rad: number;
  /** Hip angle q1 in degrees */
  q1Deg: number;
  /** Knee angle q2 in degrees */
  q2Deg: number;
}

export interface IKResult {
  legId: LegId;
  valid: boolean;
  reachable: boolean;
  withinLimits: boolean;
  singularWarning: boolean;
  target: Vec2;
  /** Intermediate cosine law value D */
  D: number;
  /** Distance from hip to target foot (mm) */
  distance: number;
  minReach: number;
  maxReach: number;
  angles: JointAngles2DOF | null;
  servoAngles: {
    hipServoDeg: number;
    kneeServoDeg: number;
  } | null;
  error?: string;
}

export interface FKResult {
  legId: LegId;
  hip: Vec2;
  knee: Vec2;
  foot: Vec2;
  L1: number;
  L2: number;
}

export type EightServoAngles = Record<ServoId, number>;
export type EightJointAngles = Record<LegId, { q1Deg: number; q2Deg: number }>;

export interface GaitParameters {
  type: GaitType;
  label: string;
  description: string;
  /** Gait cycles per second (Hz) */
  frequencyHz: number;
  /** Total horizontal stride length (mm) */
  stepLengthMm: number;
  /** Peak foot clearance height during swing (mm) */
  stepHeightMm: number;
  /** Fraction of cycle the leg is on the ground (stance), 0..1 */
  dutyFactor: number;
  /** Per-leg normalized phase offsets [0, 1) */
  phaseOffsets: Record<LegId, number>;
  /** Speed multiplier 0.1..2.0 */
  speedMultiplier: number;
}

export interface LegPhaseState {
  legId: LegId;
  /** Normalized cycle phase [0, 1) */
  phase: number;
  isSwing: boolean;
  /** Progress inside current phase (swing or stance) [0, 1] */
  subPhase: number;
  footTarget: Vec2;
}

export interface BodyPoseOffsets {
  /** Height delta relative to defaultStandHeight (mm). Positive = body higher. */
  heightDeltaMm: number;
  /** Fore-aft body shift (mm). Positive = body shifts forward (feet move -x). */
  shiftXMm: number;
  /** Body pitch angle (deg). Positive = nose tilts upward / rear lower. */
  pitchDeg: number;
}

export interface SensorTelemetry {
  timestamp: number;
  source: 'SIMULATED' | 'ESP32';
  batteryVoltage: number;
  batteryPercent: number;
  currentDrawAmps: number;
  imu: {
    available: boolean;
    rollDeg: number;
    pitchDeg: number;
    yawDeg: number;
    accelX: number;
    accelY: number;
    accelZ: number;
  };
  esp32TempC: number | null;
  wifiRssiDbm: number | null;
  loopHz: number;
  uptimeSec: number;
}

export interface CommandValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedServos?: EightServoAngles;
}

export interface EmergencyStopState {
  active: boolean;
  reason: string | null;
  triggeredAt: number | null;
  source: 'UI' | 'HOTKEY' | 'SAFETY_LIMIT' | 'ESP32' | 'DISCONNECT' | null;
}

export interface LogEntry {
  id: number;
  timestamp: number;
  level: 'INFO' | 'WARN' | 'ERROR' | 'TX' | 'RX';
  source: string;
  message: string;
}

export interface RobotStateSnapshot {
  /** Currently applied (smoothed) servo angles (deg, servo space 0..180) */
  currentServoAngles: EightServoAngles;
  /** Target servo angles (deg, servo space 0..180) */
  targetServoAngles: EightServoAngles;
  /** Currently applied mathematical joint angles (deg) */
  currentMathAngles: EightJointAngles;
  /** Target mathematical joint angles (deg) */
  targetMathAngles: EightJointAngles;
  /** Current foot positions in each leg's sagittal plane (mm) */
  footTargets: Record<LegId, Vec2>;
  /** Last IK solution diagnostics per leg */
  ikResults: Record<LegId, IKResult>;
  /** Phase scheduler output per leg */
  legPhases: Record<LegId, LegPhaseState>;
  /** Global gait phase [0, 1) */
  gaitCyclePhase: number;
  /** Active movement command */
  movementCommand: MovementCommand;
  /** Active discrete action */
  activeAction: RobotActionType;
  /** Active gait */
  activeGait: GaitType;
  /** Is robot currently executing a gait loop? */
  isWalking: boolean;
  /** Is robot interpolating a preset action transition? */
  isTransitioning: boolean;
  /** Estimated body pitch in world frame (deg) derived from leg geometry */
  estimatedBodyPitchDeg: number;
  /** Body offset targets */
  bodyOffsets: BodyPoseOffsets;
  /** Last manual override flag (e.g., individual servo slider drag) */
  manualOverride: boolean;
  /** Active safety / motion error banner */
  lastError: string | null;
  /** Timestamp of snapshot */
  timestamp: number;
}
