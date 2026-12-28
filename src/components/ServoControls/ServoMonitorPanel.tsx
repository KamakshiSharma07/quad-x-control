import { AlertTriangle, ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import {
  LEG_IDS,
  SERVO_IDS,
} from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { checkServoLimits } from '../../robotics/safety/jointLimits';
import { servoAngleToPulseUs } from '../../robotics/hardware/servoMapper';

export function ServoMonitorPanel({
  robot,
  compact = false,
}: {
  robot: RobotControllerHandle;
  compact?: boolean;
}) {
  const { config, snapshot, estop } = robot;

  return (
    <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            8-Servo Live Monitor
          </h3>
          <p className="text-[11px] text-slate-400">
            4 legs × (HIP + KNEE) · Actual vs target command angles
          </p>
        </div>
        <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
          8 CH ACTIVE
        </span>
      </div>

      <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'}`}>
        {SERVO_IDS.map((id) => {
          const cfg = config.servos[id];
          const cur = snapshot.currentServoAngles[id];
          const tgt = snapshot.targetServoAngles[id];
          const delta = tgt - cur;
          const pct =
            ((cur - cfg.minServoDeg) / Math.max(1, cfg.maxServoDeg - cfg.minServoDeg)) * 100;
          const nearLimit =
            cur <= cfg.minServoDeg + 4 ||
            cur >= cfg.maxServoDeg - 4 ||
            !checkServoLimits(cur, cfg).withinLimits;
          const pulse = servoAngleToPulseUs(cur, cfg);

          return (
            <div
              key={id}
              className={`rounded-lg border p-2.5 transition ${
                estop.active
                  ? 'border-red-500/30 bg-red-950/15'
                  : nearLimit
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : 'border-slate-800/90 bg-chassis-900/90'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-white">{id}</span>
                  <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] text-slate-400">
                    CH{cfg.channel}
                  </span>
                </div>
                {nearLimit && <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
                {!nearLimit && Math.abs(delta) > 0.6 && (
                  delta > 0 ? (
                    <ArrowUp className="h-3 w-3 text-cyan-400" />
                  ) : (
                    <ArrowDown className="h-3 w-3 text-amber-400" />
                  )
                )}
              </div>

              <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-base font-bold text-cyan-300">{cur.toFixed(1)}°</span>
                <span className="text-[10px] text-slate-400">
                  TGT {tgt.toFixed(1)}°
                </span>
              </div>

              {/* Range progress bar */}
              <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    estop.active
                      ? 'bg-red-500'
                      : cfg.jointType === 'HIP'
                        ? 'bg-cyan-400'
                        : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                />
              </div>

              {!compact && (
                <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] text-slate-500">
                  <span>
                    LIM {cfg.minServoDeg}–{cfg.maxServoDeg}°
                  </span>
                  <span>
                    {cfg.direction === 1 ? '+1' : '-1'} · {pulse}µs
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!compact && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <div className="flex flex-wrap gap-3 font-mono text-[10px] text-slate-400">
            {LEG_IDS.map((leg) => (
              <span key={leg}>
                {leg}: q1=<span className="text-cyan-300">{snapshot.currentMathAngles[leg].q1Deg.toFixed(0)}°</span>{' '}
                q2=<span className="text-amber-300">{snapshot.currentMathAngles[leg].q2Deg.toFixed(0)}°</span>
              </span>
            ))}
          </div>
          <button
            type="button"
            disabled={estop.active}
            onClick={() => robot.triggerAction('RESET')}
            className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" /> Reset Pose
          </button>
        </div>
      )}
    </div>
  );
}
