import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Compass, Send } from 'lucide-react';
import { LEG_IDS, LegId } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { solve2DOFIK } from '../../robotics/kinematics/inverseKinematics';
import { getLegServoIds } from '../../robotics/kinematics/robotGeometry';
import { LegDiagram2D } from './LegDiagram2D';
import { RobotScene3D } from '../Robot3D/RobotScene3D';

export function IKWorkbench({ robot }: { robot: RobotControllerHandle }) {
  const { config, snapshot, estop } = robot;
  const [selectedLeg, setSelectedLeg] = useState<LegId>('FL');
  const [targetX, setTargetX] = useState<number>(Math.round(snapshot.footTargets.FL.x));
  const [targetZ, setTargetZ] = useState<number>(Math.round(snapshot.footTargets.FL.z));
  const [showRadians, setShowRadians] = useState(false);

  useEffect(() => {
    setTargetX(Math.round(snapshot.footTargets[selectedLeg].x));
    setTargetZ(Math.round(snapshot.footTargets[selectedLeg].z));
  }, [selectedLeg]); // eslint-disable-line react-hooks/exhaustive-deps

  const leg = config.legs[selectedLeg];
  const { hipId, kneeId } = getLegServoIds(selectedLeg);
  const ikPreview = solve2DOFIK(
    leg,
    { x: targetX, z: targetZ },
    config.servos[hipId],
    config.servos[kneeId]
  );

  const handleApply = () => {
    robot.applyLegIKTarget(selectedLeg, { x: targetX, z: targetZ });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Inverse Kinematics — 2 DOF Engine</h2>
          <p className="text-xs text-slate-400">
            Planar two-link IK per leg with reachability validation, knee bend configuration, and servo zero/direction mapping.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {LEG_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedLeg(id)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition ${
                selectedLeg === id
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-chassis-850 text-slate-400 hover:text-white'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      {/* Equation Reference Banner */}
      <div className="rounded-xl border border-slate-800 bg-chassis-900/90 px-4 py-2.5 font-mono text-[11px] text-slate-300">
        <span className="text-cyan-400">D</span> = (x² + z² − L1² − L2²) / (2·L1·L2) &nbsp;|&nbsp;{' '}
        <span className="text-amber-400">q2</span> = atan2(±√(1 − D²), D) &nbsp;|&nbsp;{' '}
        <span className="text-emerald-400">q1</span> = atan2(z, x) − atan2(L2·sin(q2), L1 + L2·cos(q2))
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Interactive 2D Diagram */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel xl:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
              <Compass className="h-4 w-4 text-cyan-400" />
              {selectedLeg} Sagittal Plane (x, z)
            </h3>
            <span className="font-mono text-[10px] text-slate-400">
              L1={leg.L1}mm · L2={leg.L2}mm
            </span>
          </div>

          <LegDiagram2D
            leg={leg}
            target={{ x: targetX, z: targetZ }}
            ikResult={ikPreview}
            onPickTarget={(pt) => {
              setTargetX(pt.x);
              setTargetZ(pt.z);
            }}
          />

          {/* Knee Bend Toggle */}
          <div className="flex items-center justify-between rounded-lg bg-chassis-900/90 px-3 py-2 text-xs">
            <span className="font-mono text-[11px] text-slate-400">Knee Bend Direction</span>
            <div className="flex gap-1.5">
              {(['backward', 'forward'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() =>
                    robot.updateConfig((prev) => ({
                      ...prev,
                      legs: {
                        ...prev.legs,
                        [selectedLeg]: { ...prev.legs[selectedLeg], kneeBendDirection: dir },
                      },
                    }))
                  }
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase transition ${
                    leg.kneeBendDirection === dir
                      ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Middle: Controls & Diagnostics */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel xl:col-span-4">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Foot Target Coordinates
            </h3>

            <div>
              <div className="mb-1 flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Horizontal X (+Fwd)</span>
                <span className="text-cyan-300">{targetX} mm</span>
              </div>
              <input
                type="range"
                min={-160}
                max={160}
                step={1}
                value={targetX}
                onChange={(e) => setTargetX(Number(e.target.value))}
                className="robo-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Vertical Z (−Down)</span>
                <span className="text-amber-300">{targetZ} mm</span>
              </div>
              <input
                type="range"
                min={-210}
                max={40}
                step={1}
                value={targetZ}
                onChange={(e) => setTargetZ(Number(e.target.value))}
                className="robo-slider robo-slider-amber w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-mono text-slate-400">
                X (mm)
                <input
                  type="number"
                  value={targetX}
                  onChange={(e) => setTargetX(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-chassis-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block text-[10px] font-mono text-slate-400">
                Z (mm)
                <input
                  type="number"
                  value={targetZ}
                  onChange={(e) => setTargetZ(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-chassis-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Reachability & Limit Status */}
          <div
            className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
              ikPreview.valid
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/40 bg-red-500/10 text-red-200'
            }`}
          >
            {ikPreview.valid ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            )}
            <div className="font-mono text-[11px] leading-snug">
              {ikPreview.valid
                ? `Valid solution · Dist ${ikPreview.distance.toFixed(1)} mm (range ${ikPreview.minReach.toFixed(0)}–${ikPreview.maxReach.toFixed(0)} mm)`
                : ikPreview.error}
              {ikPreview.singularWarning && ikPreview.valid && (
                <div className="mt-1 text-amber-300">⚠ Near full extension/fold singularity.</div>
              )}
            </div>
          </div>

          {/* Calculated Outputs */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase text-slate-400">
                Computed Solution
              </span>
              <button
                type="button"
                onClick={() => setShowRadians((v) => !v)}
                className="rounded border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-slate-800"
              >
                {showRadians ? 'UNITS: RAD' : 'UNITS: DEG'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">COSINE D</div>
                <div className="font-bold text-white">
                  {Number.isFinite(ikPreview.D) ? ikPreview.D.toFixed(4) : 'NaN'}
                </div>
              </div>
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">DISTANCE r</div>
                <div className="font-bold text-white">
                  {Number.isFinite(ikPreview.distance) ? `${ikPreview.distance.toFixed(1)} mm` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">HIP q1</div>
                <div className="font-bold text-cyan-300">
                  {ikPreview.angles
                    ? showRadians
                      ? `${ikPreview.angles.q1Rad.toFixed(3)} rad`
                      : `${ikPreview.angles.q1Deg.toFixed(2)}°`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">KNEE q2</div>
                <div className="font-bold text-amber-300">
                  {ikPreview.angles
                    ? showRadians
                      ? `${ikPreview.angles.q2Rad.toFixed(3)} rad`
                      : `${ikPreview.angles.q2Deg.toFixed(2)}°`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">{hipId} SERVO</div>
                <div className="font-bold text-slate-100">
                  {ikPreview.servoAngles ? `${ikPreview.servoAngles.hipServoDeg.toFixed(1)}°` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-chassis-900 px-2.5 py-2">
                <div className="text-[9px] text-slate-500">{kneeId} SERVO</div>
                <div className="font-bold text-slate-100">
                  {ikPreview.servoAngles ? `${ikPreview.servoAngles.kneeServoDeg.toFixed(1)}°` : '—'}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!ikPreview.valid || estop.active}
            onClick={handleApply}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 font-mono text-xs font-bold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Send className="h-3.5 w-3.5" />
            {ikPreview.valid ? `APPLY TO ${selectedLeg} LEG` : 'INVALID TARGET BLOCKED'}
          </button>
        </div>

        {/* Right: Live 3D Confirmation */}
        <div className="xl:col-span-3">
          <RobotScene3D
            config={config}
            snapshot={snapshot}
            emergencyStopped={estop.active}
            heightClass="h-[460px]"
            compact
            highlightedLeg={selectedLeg}
            onHighlightLeg={(l) => l && setSelectedLeg(l)}
          />
        </div>
      </div>
    </div>
  );
}
