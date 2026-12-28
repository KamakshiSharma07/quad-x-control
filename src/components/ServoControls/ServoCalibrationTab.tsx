import { RotateCcw, Wrench } from 'lucide-react';
import { LEG_IDS, SERVO_IDS } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';

export function ServoCalibrationTab({ robot }: { robot: RobotControllerHandle }) {
  const { config, estop } = robot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Servo Calibration & Mounting</h2>
          <p className="text-xs text-slate-400">
            Configure mirrored directions, zero trim offsets, ESP32 pins, mechanical limits, and per-leg link lengths (saved automatically to local storage).
          </p>
        </div>
        <button
          type="button"
          onClick={robot.resetConfigToDefaults}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-chassis-850 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-amber-500/50"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Restore Defaults
        </button>
      </div>

      {/* Per-Leg Mechanical Geometry */}
      <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
        <div className="mb-3 flex items-center gap-2">
          <Wrench className="h-4 w-4 text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Per-Leg Link Lengths & Knee Orientation (2-DOF)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {LEG_IDS.map((legId) => {
            const leg = config.legs[legId];
            return (
              <div
                key={legId}
                className="space-y-2.5 rounded-lg border border-slate-800 bg-chassis-900/90 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-white">
                    {legId} · {leg.label}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                    {leg.side}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                  <label className="text-slate-400">
                    L1 Upper (mm)
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={leg.L1}
                      onChange={(e) =>
                        robot.updateConfig((prev) => ({
                          ...prev,
                          legs: {
                            ...prev.legs,
                            [legId]: { ...prev.legs[legId], L1: Number(e.target.value) || 90 },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-white"
                    />
                  </label>
                  <label className="text-slate-400">
                    L2 Lower (mm)
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={leg.L2}
                      onChange={(e) =>
                        robot.updateConfig((prev) => ({
                          ...prev,
                          legs: {
                            ...prev.legs,
                            [legId]: { ...prev.legs[legId], L2: Number(e.target.value) || 95 },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={axis} className="text-slate-400">
                      Hip {axis.toUpperCase()}
                      <input
                        type="number"
                        value={leg.hipMount[axis]}
                        onChange={(e) =>
                          robot.updateConfig((prev) => ({
                            ...prev,
                            legs: {
                              ...prev.legs,
                              [legId]: {
                                ...prev.legs[legId],
                                hipMount: {
                                  ...prev.legs[legId].hipMount,
                                  [axis]: Number(e.target.value),
                                },
                              },
                            },
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-1.5 py-1 text-white"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[10px] text-slate-400">Knee Bend</span>
                  <div className="flex gap-1">
                    {(['backward', 'forward'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() =>
                          robot.updateConfig((prev) => ({
                            ...prev,
                            legs: {
                              ...prev.legs,
                              [legId]: { ...prev.legs[legId], kneeBendDirection: dir },
                            },
                          }))
                        }
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          leg.kneeBendDirection === dir
                            ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 8-Servo Calibration Matrix */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-chassis-850/90 shadow-panel">
        <table className="w-full min-w-[780px] text-left font-mono text-xs">
          <thead className="border-b border-slate-800 bg-chassis-900/90 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-3 py-2.5">Servo ID</th>
              <th className="px-3 py-2.5">GPIO</th>
              <th className="px-3 py-2.5">Direction</th>
              <th className="px-3 py-2.5">Zero Offset (°)</th>
              <th className="px-3 py-2.5">Home Math (°)</th>
              <th className="px-3 py-2.5">Min Limit (°)</th>
              <th className="px-3 py-2.5">Max Limit (°)</th>
              <th className="px-3 py-2.5 text-right">Test Center</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {SERVO_IDS.map((id) => {
              const s = config.servos[id];
              return (
                <tr key={id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 font-bold text-white">{id}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      max={39}
                      value={s.channel}
                      onChange={(e) =>
                        robot.updateServoConfig(id, { channel: Number(e.target.value) })
                      }
                      className="w-16 rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        robot.updateServoConfig(id, { direction: s.direction === 1 ? -1 : 1 })
                      }
                      className={`rounded border px-2 py-1 text-[10px] font-bold ${
                        s.direction === 1
                          ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {s.direction === 1 ? '+1 NORMAL' : '−1 INVERT'}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step={0.5}
                      min={-30}
                      max={30}
                      value={s.zeroOffsetDeg}
                      onChange={(e) =>
                        robot.updateServoConfig(id, { zeroOffsetDeg: Number(e.target.value) })
                      }
                      className="w-20 rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step={1}
                      value={s.homeMathAngleDeg}
                      onChange={(e) =>
                        robot.updateServoConfig(id, { homeMathAngleDeg: Number(e.target.value) })
                      }
                      className="w-20 rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={s.minServoDeg}
                      onChange={(e) =>
                        robot.updateServoConfig(id, { minServoDeg: Number(e.target.value) })
                      }
                      className="w-16 rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={90}
                      max={180}
                      value={s.maxServoDeg}
                      onChange={(e) =>
                        robot.updateServoConfig(id, { maxServoDeg: Number(e.target.value) })
                      }
                      className="w-16 rounded border border-slate-700 bg-chassis-950 px-2 py-1 text-slate-100"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={estop.active}
                      onClick={() => robot.setSingleServoTarget(id, 90 + s.zeroOffsetDeg)}
                      className="rounded border border-slate-700 bg-chassis-900 px-2.5 py-1 text-[10px] text-cyan-300 hover:border-cyan-500/50 disabled:opacity-40"
                    >
                      GO 90°
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
