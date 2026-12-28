import { RotateCcw } from 'lucide-react';
import { LEG_IDS, SERVO_IDS } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { RobotScene3D } from '../Robot3D/RobotScene3D';
import { servoAngleToMathAngle, servoAngleToPulseUs } from '../../robotics/hardware/servoMapper';

export function ServoControlTab({ robot }: { robot: RobotControllerHandle }) {
  const { config, snapshot, estop } = robot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Knee & Hip Control (8 Servos)</h2>
          <p className="text-xs text-slate-400">
            Independent knee angle readout plus individual sliders for all 8 servo motors respecting configured mechanical limits.
          </p>
        </div>
        <button
          type="button"
          disabled={estop.active}
          onClick={() => robot.triggerAction('RESET')}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-chassis-850 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/50 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset All to Stand
        </button>
      </div>

      {/* Dedicated 4 Knee Angle Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {LEG_IDS.map((legId) => {
          const servoId = `${legId}_KNEE` as const;
          const cfg = config.servos[servoId];
          const cur = snapshot.currentServoAngles[servoId];
          const q2 = snapshot.currentMathAngles[legId].q2Deg;
          return (
            <div
              key={legId}
              className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-chassis-850 p-3.5"
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-amber-300">{legId} KNEE</span>
                <span className="text-slate-400">CH{cfg.channel}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-2xl font-bold text-white">{q2.toFixed(1)}°</span>
                <span className="text-xs text-amber-200">Servo {cur.toFixed(1)}°</span>
              </div>
              <div className="mt-1 font-mono text-[9px] text-slate-400">
                Bend: {config.legs[legId].kneeBendDirection.toUpperCase()} · Dir: {cfg.direction > 0 ? '+1' : '-1'}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* All 8 Servo Sliders */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:col-span-7">
          {SERVO_IDS.map((id) => {
            const cfg = config.servos[id];
            const cur = snapshot.currentServoAngles[id];
            const tgt = snapshot.targetServoAngles[id];
            const mathAng = servoAngleToMathAngle(cur, cfg);
            const pulseUs = servoAngleToPulseUs(cur, cfg);

            return (
              <div
                key={id}
                className="rounded-xl border border-slate-800 bg-chassis-850/90 p-3.5 shadow-panel"
              >
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-white">{id}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        cfg.jointType === 'HIP'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {cfg.jointType}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    GPIO {cfg.channel} · {pulseUs}µs
                  </span>
                </div>

                <div className="mb-2 flex items-baseline justify-between font-mono text-[11px] tabular-nums">
                  <span className={cfg.jointType === 'HIP' ? 'text-cyan-300' : 'text-amber-300'}>
                    Current: <strong>{cur.toFixed(1)}°</strong>
                  </span>
                  <span className="text-slate-300">
                    Target: <strong>{tgt.toFixed(1)}°</strong>
                  </span>
                  <span className="text-slate-500">
                    q={mathAng.toFixed(1)}°
                  </span>
                </div>

                <input
                  type="range"
                  min={cfg.minServoDeg}
                  max={cfg.maxServoDeg}
                  step={0.5}
                  disabled={estop.active}
                  value={tgt}
                  onChange={(e) => robot.setSingleServoTarget(id, parseFloat(e.target.value))}
                  className={`robo-slider w-full ${
                    cfg.jointType === 'KNEE' ? 'robo-slider-amber' : ''
                  }`}
                />

                <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] text-slate-500">
                  <span>MIN {cfg.minServoDeg}°</span>
                  <button
                    type="button"
                    disabled={estop.active}
                    onClick={() => robot.setSingleServoTarget(id, 90 + cfg.zeroOffsetDeg)}
                    className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-300 hover:border-cyan-500/50 disabled:opacity-40"
                  >
                    CENTER ({(90 + cfg.zeroOffsetDeg).toFixed(0)}°)
                  </button>
                  <span>MAX {cfg.maxServoDeg}°</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live 3D View */}
        <div className="xl:col-span-5">
          <RobotScene3D
            config={config}
            snapshot={snapshot}
            emergencyStopped={estop.active}
            heightClass="h-[520px]"
            compact
          />
        </div>
      </div>
    </div>
  );
}
