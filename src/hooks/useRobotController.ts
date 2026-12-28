import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BodyPoseOffsets,
  ConnectionState,
  EmergencyStopState,
  GaitParameters,
  GaitType,
  IKResult,
  LegId,
  LogEntry,
  MovementCommand,
  OperatingMode,
  RobotActionType,
  RobotConfig,
  RobotStateSnapshot,
  SERVO_IDS,
  SensorTelemetry,
  ServoConfig,
  ServoId,
  Vec2,
} from '../types/robotics';
import { DEFAULT_ROBOT_CONFIG, cloneRobotConfig } from '../robotics/kinematics/robotGeometry';
import { MotionController } from '../robotics/motion/motionController';
import { ESP32Connection } from '../robotics/hardware/esp32Connection';
import { roundServoMap } from '../robotics/hardware/servoMapper';
import { validateServoCommand } from '../robotics/safety/commandValidator';
import {
  createInitialEmergencyStop,
  resetEmergencyStop,
  triggerEmergencyStop,
} from '../robotics/safety/emergencyStop';
import { clearStoredConfig, loadStoredConfig, saveStoredConfig } from '../utils/storage';
import { clamp, roundTo } from '../utils/math';

export interface TelemetryHistoryPoint {
  time: string;
  voltage: number;
  current: number;
  pitch: number;
  roll: number;
}

const MAX_LOG_ENTRIES = 120;
const MAX_HISTORY_POINTS = 60;

export function useRobotController() {
  const [config, setConfigState] = useState<RobotConfig>(() =>
    loadStoredConfig(cloneRobotConfig(DEFAULT_ROBOT_CONFIG))
  );
  const configRef = useRef<RobotConfig>(config);
  configRef.current = config;

  const controllerRef = useRef<MotionController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new MotionController(config);
  }

  const [snapshot, setSnapshot] = useState<RobotStateSnapshot>(() =>
    controllerRef.current!.step(0.016)
  );
  const [gaitConfigs, setGaitConfigs] = useState<Record<GaitType, GaitParameters>>(() => ({
    ...controllerRef.current!.getGaitConfigs(),
  }));
  const [operatingMode, setOperatingModeState] = useState<OperatingMode>('SIMULATION');
  const operatingModeRef = useRef<OperatingMode>(operatingMode);
  operatingModeRef.current = operatingMode;

  const [connectionState, setConnectionState] = useState<ConnectionState>('DISCONNECTED');
  const [connectionDetail, setConnectionDetail] = useState<string>('Simulation active — hardware not connected');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [estop, setEstop] = useState<EmergencyStopState>(createInitialEmergencyStop);
  const estopRef = useRef<EmergencyStopState>(estop);
  estopRef.current = estop;

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 1,
      timestamp: Date.now(),
      level: 'INFO',
      source: 'SYSTEM',
      message: 'QUAD-X 8-DOF controller initialized in SIMULATION mode.',
    },
  ]);
  const logIdRef = useRef(2);

  const addLog = useCallback(
    (level: LogEntry['level'], source: string, message: string) => {
      setLogs((prev) => {
        const entry: LogEntry = {
          id: logIdRef.current++,
          timestamp: Date.now(),
          level,
          source,
          message,
        };
        const next = [entry, ...prev];
        return next.length > MAX_LOG_ENTRIES ? next.slice(0, MAX_LOG_ENTRIES) : next;
      });
    },
    []
  );

  const [telemetry, setTelemetry] = useState<SensorTelemetry>({
    timestamp: Date.now(),
    source: 'SIMULATED',
    batteryVoltage: 7.92,
    batteryPercent: 76,
    currentDrawAmps: 0.65,
    imu: {
      available: true,
      rollDeg: 0,
      pitchDeg: 0,
      yawDeg: 0,
      accelX: 0,
      accelY: 9.81,
      accelZ: 0,
    },
    esp32TempC: 39.2,
    wifiRssiDbm: null,
    loopHz: 50,
    uptimeSec: 0,
  });

  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryHistoryPoint[]>([]);
  const lastEspTxRef = useRef(0);
  const lastHwTelemetryRef = useRef<number>(0);
  const uptimeRef = useRef(0);
  const simDrainRef = useRef(0);
  const [txPacketsPerSec, setTxPacketsPerSec] = useState(0);
  const txCounterRef = useRef(0);

  // Trigger Emergency Stop helper
  const engageEstop = useCallback(
    (reason: string, source: NonNullable<EmergencyStopState['source']>) => {
      const next = triggerEmergencyStop(reason, source);
      estopRef.current = next;
      setEstop(next);
      controllerRef.current?.setEmergencyStop(true);
      esp32Ref.current?.sendEstop(true, reason);
      addLog('ERROR', 'ESTOP', `EMERGENCY STOP triggered (${source}): ${reason}`);
    },
    [addLog]
  );

  const releaseEstop = useCallback(() => {
    const next = resetEmergencyStop();
    estopRef.current = next;
    setEstop(next);
    controllerRef.current?.setEmergencyStop(false);
    esp32Ref.current?.sendEstop(false, 'Operator cleared E-Stop');
    addLog('INFO', 'ESTOP', 'Emergency Stop cleared. Ready for motion commands.');
  }, [addLog]);

  // WebSocket transport manager (strictly real connections)
  const esp32Ref = useRef<ESP32Connection | null>(null);
  useEffect(() => {
    const conn = new ESP32Connection({
      onStateChange: (state, detail) => {
        setConnectionState(state);
        setConnectionDetail(detail ?? state);
        if (state !== 'CONNECTED' && operatingModeRef.current === 'HARDWARE') {
          // Safely drop back to SIMULATION and halt motion on link loss
          setOperatingModeState('SIMULATION');
          controllerRef.current?.setMovementCommand('STOP');
          addLog('WARN', 'SAFETY', 'Lost ESP32 connection — reverted to SIMULATION and halted motion.');
        }
      },
      onLatencyUpdate: setLatencyMs,
      onLog: (level, message) => addLog(level, 'ESP32', message),
      onTimeout: () => {
        engageEstop('ESP32 heartbeat timeout', 'DISCONNECT');
      },
      onMessage: (msg) => {
        if (msg.type === 'TELEMETRY') {
          lastHwTelemetryRef.current = Date.now();
          if (msg.servos) {
            controllerRef.current?.ingestHardwareFeedback(msg.servos);
          }
          setTelemetry((prev) => {
            const cfg = configRef.current.safety;
            const voltage =
              typeof msg.batteryVoltage === 'number' ? msg.batteryVoltage : prev.batteryVoltage;
            const pct = clamp(
              Math.round(
                ((voltage - cfg.batteryLowVoltage) /
                  Math.max(0.1, cfg.batteryFullVoltage - cfg.batteryLowVoltage)) *
                  100
              ),
              0,
              100
            );
            return {
              timestamp: Date.now(),
              source: 'ESP32',
              batteryVoltage: roundTo(voltage, 2),
              batteryPercent: pct,
              currentDrawAmps:
                typeof msg.currentDrawAmps === 'number'
                  ? roundTo(msg.currentDrawAmps, 2)
                  : prev.currentDrawAmps,
              imu: msg.imu
                ? {
                    available: msg.imu.available,
                    rollDeg: roundTo(msg.imu.rollDeg, 2),
                    pitchDeg: roundTo(msg.imu.pitchDeg, 2),
                    yawDeg: roundTo(msg.imu.yawDeg, 2),
                    accelX: roundTo(msg.imu.accelX ?? 0, 2),
                    accelY: roundTo(msg.imu.accelY ?? 9.81, 2),
                    accelZ: roundTo(msg.imu.accelZ ?? 0, 2),
                  }
                : prev.imu,
              esp32TempC:
                typeof msg.esp32TempC === 'number' ? roundTo(msg.esp32TempC, 1) : prev.esp32TempC,
              wifiRssiDbm:
                typeof msg.wifiRssiDbm === 'number' ? msg.wifiRssiDbm : prev.wifiRssiDbm,
              loopHz: prev.loopHz,
              uptimeSec: typeof msg.uptimeSec === 'number' ? msg.uptimeSec : prev.uptimeSec,
            };
          });
        } else if (msg.type === 'ESTOP_STATE') {
          if (msg.active) {
            engageEstop(msg.reason ?? 'Hardware E-Stop pin asserted on ESP32', 'ESP32');
          } else {
            addLog('INFO', 'ESP32', 'Hardware E-Stop cleared by ESP32.');
          }
        } else if (msg.type === 'ERROR') {
          addLog('ERROR', 'ESP32', msg.message);
        }
      },
    });
    esp32Ref.current = conn;
    return () => {
      conn.disconnect(true);
    };
  }, [addLog, engageEstop]);

  // Keep ESP32 timing synced with safety settings
  useEffect(() => {
    esp32Ref.current?.setTiming(
      config.safety.heartbeatIntervalMs,
      config.safety.wsTimeoutMs
    );
  }, [config.safety.heartbeatIntervalMs, config.safety.wsTimeoutMs]);

  // Real-time 50 Hz simulation / control loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiAccum = 0;
    let telemetryAccum = 0;
    let ppsAccum = 0;

    const tick = (now: number) => {
      const dtSec = clamp((now - lastTime) / 1000, 0.001, 0.05);
      lastTime = now;
      uptimeRef.current += dtSec;
      uiAccum += dtSec;
      telemetryAccum += dtSec;
      ppsAccum += dtSec;

      const ctrl = controllerRef.current!;
      const snap = ctrl.step(dtSec);

      // Send servo targets to ESP32 ONLY in HARDWARE mode when genuinely CONNECTED
      if (
        operatingModeRef.current === 'HARDWARE' &&
        !estopRef.current.active &&
        esp32Ref.current?.getState() === 'CONNECTED' &&
        now - lastEspTxRef.current >= 40 // 25 Hz command rate
      ) {
        const validation = validateServoCommand(
          snap.currentServoAngles,
          configRef.current,
          estopRef.current.active
        );
        if (validation.valid && validation.sanitizedServos) {
          const sent = esp32Ref.current.sendServos(roundServoMap(validation.sanitizedServos, 1));
          if (sent) {
            lastEspTxRef.current = now;
            txCounterRef.current += 1;
          }
        }
      }

      if (ppsAccum >= 1.0) {
        setTxPacketsPerSec(txCounterRef.current);
        txCounterRef.current = 0;
        ppsAccum = 0;
      }

      // Throttle React state updates to ~30 Hz for silky UI & 3D rendering
      if (uiAccum >= 0.033) {
        setSnapshot(snap);
        uiAccum = 0;
      }

      // Update simulated telemetry (ONLY when not receiving fresh ESP32 telemetry)
      if (telemetryAccum >= 0.5) {
        telemetryAccum = 0;
        const hwFresh = Date.now() - lastHwTelemetryRef.current < 2500;
        if (!hwFresh) {
          const cfg = configRef.current.safety;
          // Estimate simulated current draw based on servo activity
          let movingJoints = 0;
          for (const id of SERVO_IDS) {
            if (Math.abs(snap.targetServoAngles[id] - snap.currentServoAngles[id]) > 0.6) {
              movingJoints++;
            }
          }
          const loadAmps = estopRef.current.active
            ? 0.18
            : snap.isWalking
              ? 1.55 + Math.sin(uptimeRef.current * 4) * 0.25 + movingJoints * 0.09
              : 0.58 + movingJoints * 0.14;
          simDrainRef.current += loadAmps * 0.00018;
          const v = clamp(
            7.95 - simDrainRef.current - loadAmps * 0.08 + Math.sin(uptimeRef.current * 0.7) * 0.02,
            cfg.batteryLowVoltage - 0.1,
            cfg.batteryFullVoltage
          );
          const pct = clamp(
            Math.round(
              ((v - cfg.batteryLowVoltage) /
                Math.max(0.1, cfg.batteryFullVoltage - cfg.batteryLowVoltage)) *
                100
            ),
            0,
            100
          );
          const simRoll = snap.isWalking
            ? Math.sin(snap.gaitCyclePhase * Math.PI * 2) * (snap.activeGait === 'PACE' ? 3.8 : 1.5)
            : 0;
          const simPitch = snap.estimatedBodyPitchDeg;

          setTelemetry({
            timestamp: Date.now(),
            source: 'SIMULATED',
            batteryVoltage: roundTo(v, 2),
            batteryPercent: pct,
            currentDrawAmps: roundTo(loadAmps, 2),
            imu: {
              available: true,
              rollDeg: roundTo(simRoll, 2),
              pitchDeg: roundTo(simPitch, 2),
              yawDeg: 0,
              accelX: roundTo(Math.sin((simPitch * Math.PI) / 180) * 9.81, 2),
              accelY: roundTo(Math.cos((simPitch * Math.PI) / 180) * 9.81, 2),
              accelZ: roundTo(Math.sin((simRoll * Math.PI) / 180) * 9.81, 2),
            },
            esp32TempC: roundTo(39 + loadAmps * 2.1, 1),
            wifiRssiDbm: null,
            loopHz: Math.round(1 / Math.max(0.005, dtSec)),
            uptimeSec: Math.floor(uptimeRef.current),
          });

          setTelemetryHistory((prev) => {
            const label = new Date().toLocaleTimeString('en-US', {
              hour12: false,
              minute: '2-digit',
              second: '2-digit',
            });
            const next = [
              ...prev,
              {
                time: label,
                voltage: roundTo(v, 2),
                current: roundTo(loadAmps, 2),
                pitch: roundTo(simPitch, 1),
                roll: roundTo(simRoll, 1),
              },
            ];
            return next.length > MAX_HISTORY_POINTS ? next.slice(-MAX_HISTORY_POINTS) : next;
          });
        } else {
          // Record history from live ESP32 telemetry
          setTelemetry((cur) => {
            setTelemetryHistory((prev) => {
              const label = new Date().toLocaleTimeString('en-US', {
                hour12: false,
                minute: '2-digit',
                second: '2-digit',
              });
              const next = [
                ...prev,
                {
                  time: label,
                  voltage: cur.batteryVoltage,
                  current: cur.currentDrawAmps,
                  pitch: cur.imu.pitchDeg,
                  roll: cur.imu.rollDeg,
                },
              ];
              return next.length > MAX_HISTORY_POINTS ? next.slice(-MAX_HISTORY_POINTS) : next;
            });
            return cur;
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard E-Stop hotkey (Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !estopRef.current.active) {
        engageEstop('Keyboard Escape hotkey', 'HOTKEY');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engageEstop]);

  // Public actions
  const updateConfig = useCallback((updater: (prev: RobotConfig) => RobotConfig) => {
    setConfigState((prev) => {
      const next = updater(prev);
      saveStoredConfig(next);
      controllerRef.current?.updateConfig(next);
      return next;
    });
  }, []);

  const updateServoConfig = useCallback(
    (servoId: ServoId, patch: Partial<ServoConfig>) => {
      updateConfig((prev) => ({
        ...prev,
        servos: {
          ...prev.servos,
          [servoId]: { ...prev.servos[servoId], ...patch },
        },
      }));
    },
    [updateConfig]
  );

  const resetConfigToDefaults = useCallback(() => {
    clearStoredConfig();
    const fresh = cloneRobotConfig(DEFAULT_ROBOT_CONFIG);
    setConfigState(fresh);
    controllerRef.current?.updateConfig(fresh);
    addLog('INFO', 'CONFIG', 'Restored default mechanical & servo calibration configuration.');
  }, [addLog]);

  const setMovementCommand = useCallback(
    (cmd: MovementCommand) => {
      const res = controllerRef.current!.setMovementCommand(cmd);
      if (!res.accepted && res.error) {
        addLog('WARN', 'MOTION', res.error);
      } else if (cmd !== 'IDLE') {
        addLog('INFO', 'MOTION', `Command -> ${cmd}`);
      }
      setSnapshot(controllerRef.current!.step(0.001));
    },
    [addLog]
  );

  const triggerAction = useCallback(
    (action: RobotActionType) => {
      const res = controllerRef.current!.triggerAction(action);
      if (!res.accepted && res.error) {
        addLog('ERROR', 'ACTION', res.error);
      } else {
        addLog('INFO', 'ACTION', `Executed action: ${action}`);
      }
      setSnapshot(controllerRef.current!.step(0.001));
    },
    [addLog]
  );

  const setBodyOffsets = useCallback(
    (patch: Partial<BodyPoseOffsets>) => {
      const res = controllerRef.current!.setBodyOffsets(patch);
      if (!res.accepted && res.error) {
        addLog('WARN', 'POSE', res.error);
      }
      setSnapshot(controllerRef.current!.step(0.001));
    },
    [addLog]
  );

  const setSingleServoTarget = useCallback(
    (servoId: ServoId, angleDeg: number) => {
      const res = controllerRef.current!.setSingleServoTarget(servoId, angleDeg);
      if (!res.accepted && res.error) {
        addLog('WARN', 'SERVO', res.error);
      }
      setSnapshot(controllerRef.current!.step(0.001));
    },
    [addLog]
  );

  const applyLegIKTarget = useCallback(
    (legId: LegId, target: Vec2): IKResult => {
      const res = controllerRef.current!.applyLegIKTarget(legId, target);
      if (!res.accepted) {
        addLog('ERROR', 'IK', res.result.error ?? `${legId}: Unreachable target`);
      } else {
        addLog(
          'INFO',
          'IK',
          `${legId} -> (${target.x.toFixed(1)}, ${target.z.toFixed(1)}) mm [q1=${res.result.angles?.q1Deg.toFixed(1)}°, q2=${res.result.angles?.q2Deg.toFixed(1)}°]`
        );
      }
      setSnapshot(controllerRef.current!.step(0.001));
      return res.result;
    },
    [addLog]
  );

  const setActiveGait = useCallback(
    (gait: GaitType) => {
      controllerRef.current!.setActiveGait(gait);
      setSnapshot(controllerRef.current!.step(0.001));
      addLog('INFO', 'GAIT', `Active gait switched to ${gait}`);
    },
    [addLog]
  );

  const updateGaitConfig = useCallback((type: GaitType, patch: Partial<GaitParameters>) => {
    controllerRef.current!.updateGaitConfig(type, patch);
    setGaitConfigs({ ...controllerRef.current!.getGaitConfigs() });
  }, []);

  const connectESP32 = useCallback(
    (endpoint?: string) => {
      const url = endpoint ?? configRef.current.wsEndpoint;
      if (endpoint && endpoint !== configRef.current.wsEndpoint) {
        updateConfig((prev) => ({ ...prev, wsEndpoint: endpoint }));
      }
      esp32Ref.current?.connect(url);
    },
    [updateConfig]
  );

  const disconnectESP32 = useCallback(() => {
    esp32Ref.current?.disconnect();
    if (operatingModeRef.current === 'HARDWARE') {
      setOperatingModeState('SIMULATION');
    }
  }, []);

  const setOperatingMode = useCallback(
    (mode: OperatingMode) => {
      if (mode === 'HARDWARE' && connectionState !== 'CONNECTED') {
        addLog(
          'WARN',
          'MODE',
          'Cannot enable HARDWARE mode while ESP32 is disconnected. Connect via WebSocket first.'
        );
        return false;
      }
      setOperatingModeState(mode);
      addLog('INFO', 'MODE', `Operating mode switched to ${mode}.`);
      return true;
    },
    [addLog, connectionState]
  );

  const clearLogs = useCallback(() => setLogs([]), []);

  return {
    config,
    snapshot,
    gaitConfigs,
    operatingMode,
    connectionState,
    connectionDetail,
    latencyMs,
    txPacketsPerSec,
    estop,
    telemetry,
    telemetryHistory,
    logs,
    updateConfig,
    updateServoConfig,
    resetConfigToDefaults,
    setMovementCommand,
    triggerAction,
    setBodyOffsets,
    setSingleServoTarget,
    applyLegIKTarget,
    setActiveGait,
    updateGaitConfig,
    connectESP32,
    disconnectESP32,
    setOperatingMode,
    engageEstop,
    releaseEstop,
    addLog,
    clearLogs,
  };
}

export type RobotControllerHandle = ReturnType<typeof useRobotController>;
