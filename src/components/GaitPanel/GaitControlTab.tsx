import { Play, Square } from 'lucide-react';
import { GaitType, LEG_IDS } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { wrapPhase } from '../../utils/math';

const GAIT_LIST: GaitType[] = ['CRAWL', 'TROT', 'PACE', 'STATIC_WALK'];

export function GaitControlTab({ robot }: { robot: RobotControllerHandle }) {
  const { gaitConfigs, snapshot, estop } = robot;
  const activeType = snapshot.activeGait;
  const cfg = gaitConfigs[activeType];
  const swingPct = (1 - cfg.dutyFactor) * 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Walking & Gait Settings</h2>
          <p className="text-xs text-slate-400">
            Phase-based gait scheduler generating 2-DOF sagittal-plane foot trajectories fed straight into the inverse kinematics solver.
          </p>
        </div>
        <div className="flex gap-2">
          {snapshot.isWalking ? (
            <button
              type="button"
              onClick={() => robot.setMovementCommand('STOP')}
              className="flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-500/20 px-3 py-1.5 font-mono text-xs font-bold text-red-200 hover:bg-red-500/30"
            >
              <Square className="h-3.5 w-3.5 fill-current" /> STOP GAIT
            </button>
          ) : (
            <button
              type="button"
              disabled={estop.active}
              onClick={() => robot.setMovementCommand('FORWARD')}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-600/90 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> TEST {activeType}
            </button>
          )}
        </div>
      </div>

      {/* 4 Gait Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {GAIT_LIST.map((type) => {
          const g = gaitConfigs[type];
          const isActive = type === activeType;
          return (
            <button
              key={type}
              type="button"
              onClick={() => robot.setActiveGait(type)}
              className={`rounded-xl border p-4 text-left transition ${
                isActive
                  ? 'border-cyan-500/60 bg-cyan-500/12 shadow-glow-cyan'
                  : 'border-slate-800 bg-chassis-850/90 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-white">{g.label}</span>
                {isActive && (
                  <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{g.description}</p>
              <div className="mt-3 flex justify-between font-mono text-[10px] text-slate-300">
                <span>Freq {g.frequencyHz.toFixed(2)} Hz</span>
                <span>Duty {(g.dutyFactor * 100).toFixed(0)}%</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Phase Schedule Timeline Diagram */}
      <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Phase Timeline ({cfg.label}) — Swing {swingPct.toFixed(0)}% / Stance {(cfg.dutyFactor * 100).toFixed(0)}%
          </h3>
          <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-4 rounded-sm bg-sky-500/70" /> Swing (Air)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-4 rounded-sm bg-emerald-500/35" /> Stance (Ground)
            </span>
            <span className="text-cyan-300">
              Cycle: {(snapshot.gaitCyclePhase * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          {LEG_IDS.map((legId) => {
            const offset = cfg.phaseOffsets[legId];
            const legState = snapshot.legPhases[legId];
            // Build 100 discrete 1%-width cells so wrapped swing windows render cleanly
            const cells = Array.from({ length: 50 }, (_, i) => {
              const p = wrapPhase(i / 50 + offset);
              return p < 1 - cfg.dutyFactor;
            });

            return (
              <div key={legId} className="flex items-center gap-3">
                <div className="w-16 shrink-0 font-mono text-xs">
                  <span className="font-bold text-white">{legId}</span>
                  <div className="text-[9px] text-slate-500">φ={offset.toFixed(2)}</div>
                </div>

                <div className="relative flex h-7 flex-1 overflow-hidden rounded-lg border border-slate-800 bg-chassis-950">
                  {cells.map((isSw, i) => (
                    <div
                      key={i}
                      className={`h-full flex-1 ${
                        isSw ? 'bg-sky-500/65' : 'bg-emerald-500/20'
                      }`}
                    />
                  ))}
                  {/* Moving phase cursor */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-300 shadow-[0_0_8px_#fbbf24]"
                    style={{ left: `${snapshot.gaitCyclePhase * 100}%` }}
                  />
                </div>

                <div className="w-20 shrink-0 text-right font-mono text-[10px]">
                  <span
                    className={`rounded px-1.5 py-0.5 font-semibold ${
                      snapshot.isWalking && legState.isSwing
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {legState.isSwing ? 'SWING' : 'STANCE'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Trajectory Parameters ({cfg.label})
          </h3>

          {[
            {
              label: 'Gait Frequency',
              key: 'frequencyHz' as const,
              min: 0.25,
              max: 2.5,
              step: 0.05,
              unit: 'Hz',
            },
            {
              label: 'Walking Speed Multiplier',
              key: 'speedMultiplier' as const,
              min: 0.2,
              max: 2.0,
              step: 0.05,
              unit: '×',
            },
            {
              label: 'Step Length',
              key: 'stepLengthMm' as const,
              min: 15,
              max: 80,
              step: 1,
              unit: 'mm',
            },
            {
              label: 'Step Height',
              key: 'stepHeightMm' as const,
              min: 8,
              max: 50,
              step: 1,
              unit: 'mm',
            },
            {
              label: 'Stance Duty Factor',
              key: 'dutyFactor' as const,
              min: 0.4,
              max: 0.88,
              step: 0.01,
              unit: '',
            },
          ].map((item) => (
            <div key={item.key}>
              <div className="mb-1 flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">{item.label}</span>
                <span className="text-cyan-300">
                  {cfg[item.key].toFixed(item.step < 1 ? 2 : 0)} {item.unit}
                </span>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                step={item.step}
                value={cfg[item.key]}
                onChange={(e) =>
                  robot.updateGaitConfig(activeType, { [item.key]: parseFloat(e.target.value) })
                }
                className="robo-slider w-full"
              />
            </div>
          ))}
        </div>

        {/* Per-Leg Phase Offset Tuning */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Leg Phase Offsets [0.00 – 0.99]
          </h3>
          <p className="text-[11px] text-slate-400">
            Adjust normalized phase offset per leg to tune static stability or synchronize diagonal / lateral pairs.
          </p>
          {LEG_IDS.map((legId) => (
            <div key={legId}>
              <div className="mb-1 flex justify-between font-mono text-[11px]">
                <span className="font-bold text-white">{legId} Offset</span>
                <span className="text-amber-300">{cfg.phaseOffsets[legId].toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={cfg.phaseOffsets[legId]}
                onChange={(e) =>
                  robot.updateGaitConfig(activeType, {
                    phaseOffsets: {
                      ...cfg.phaseOffsets,
                      [legId]: parseFloat(e.target.value),
                    },
                  })
                }
                className="robo-slider robo-slider-amber w-full"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
