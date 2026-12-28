import { useState } from 'react';
import { LEG_IDS, LegId, RobotActionType } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { RobotScene3D } from './RobotScene3D';
import { compute2DOFFKDeg } from '../../robotics/kinematics/forwardKinematics';

const QUICK_POSES: { action: RobotActionType; label: string }[] = [
  { action: 'STAND', label: 'Stand' },
  { action: 'SIT', label: 'Sit' },
  { action: 'LIE_DOWN', label: 'Lie Down' },
  { action: 'STAND_UP', label: 'Stand Up' },
  { action: 'WALK', label: 'Walk' },
  { action: 'TROT', label: 'Trot' },
  { action: 'STOP', label: 'Stop' },
  { action: 'RESET', label: 'Reset' },
];

export function RobotSimTab({ robot }: { robot: RobotControllerHandle }) {
  const [selectedLeg, setSelectedLeg] = useState<LegId | null>(null);
  const { config, snapshot, estop } = robot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">3D Robot Simulation</h2>
          <p className="text-xs text-slate-400">
            Interactive kinematic rig driven directly by calculated 2-DOF joint angles (drag to orbit, scroll to zoom, click a leg to inspect).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_POSES.map((p) => (
            <button
              key={p.action}
              type="button"
              disabled={estop.active}
              onClick={() => robot.triggerAction(p.action)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                snapshot.activeAction === p.action
                  ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700/80 bg-chassis-850 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <RobotScene3D
        config={config}
        snapshot={snapshot}
        emergencyStopped={estop.active}
        heightClass="h-[520px]"
        highlightedLeg={selectedLeg}
        onHighlightLeg={setSelectedLeg}
      />

      {/* Per-Leg Live Kinematic Telemetry Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LEG_IDS.map((legId) => {
          const leg = config.legs[legId];
          const math = snapshot.currentMathAngles[legId];
          const fk = compute2DOFFKDeg(leg, math.q1Deg, math.q2Deg);
          const hipServo = snapshot.currentServoAngles[`${legId}_HIP`];
          const kneeServo = snapshot.currentServoAngles[`${legId}_KNEE`];
          const isSelected = selectedLeg === legId;
          const phase = snapshot.legPhases[legId];

          return (
            <button
              key={legId}
              type="button"
              onClick={() => setSelectedLeg(isSelected ? null : legId)}
              className={`rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-amber-500/60 bg-amber-500/10'
                  : 'border-slate-800 bg-chassis-850/90 hover:border-slate-700'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-white">
                  {legId} · {leg.label}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                    snapshot.isWalking && phase.isSwing
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {snapshot.isWalking ? (phase.isSwing ? 'SWING' : 'STANCE') : 'HOLD'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
                <div className="text-slate-400">Hip q1:</div>
                <div className="text-right text-cyan-300">{math.q1Deg.toFixed(1)}°</div>
                <div className="text-slate-400">Knee q2:</div>
                <div className="text-right text-amber-300">{math.q2Deg.toFixed(1)}°</div>
                <div className="text-slate-400">Servo H/K:</div>
                <div className="text-right text-slate-200">
                  {hipServo.toFixed(0)}° / {kneeServo.toFixed(0)}°
                </div>
                <div className="text-slate-400">Foot (x,z):</div>
                <div className="text-right text-slate-300">
                  {fk.foot.x.toFixed(0)}, {fk.foot.z.toFixed(0)} mm
                </div>
                <div className="text-slate-400">Knee bend:</div>
                <div className="text-right uppercase text-slate-400">{leg.kneeBendDirection}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
