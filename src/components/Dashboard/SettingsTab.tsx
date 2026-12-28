import { RotateCcw, ShieldCheck } from 'lucide-react';
import type { RobotControllerHandle } from '../../hooks/useRobotController';

export function SettingsTab({ robot }: { robot: RobotControllerHandle }) {
  const { config } = robot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">System & Safety Settings</h2>
          <p className="text-xs text-slate-400">
            Configure body dimensions, safe height envelopes, angular velocity limits, heartbeat timeouts, and battery thresholds.
          </p>
        </div>
        <button
          type="button"
          onClick={robot.resetConfigToDefaults}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-chassis-850 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-amber-500/50"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset All Configs
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Chassis Dimensions */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Robot Profile & Chassis Geometry
          </h3>

          <label className="block font-mono text-[10px] text-slate-400">
            Robot Name
            <input
              type="text"
              value={config.name}
              onChange={(e) => robot.updateConfig((p) => ({ ...p, name: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-chassis-950 px-3 py-1.5 text-xs text-white"
            />
          </label>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
            {(
              [
                ['Length (mm)', 'length'],
                ['Width (mm)', 'width'],
                ['Height (mm)', 'height'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="text-slate-400">
                {label}
                <input
                  type="number"
                  value={config.body[key]}
                  onChange={(e) =>
                    robot.updateConfig((p) => ({
                      ...p,
                      body: { ...p.body, [key]: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
            {(
              [
                ['Stand H (mm)', 'defaultStandHeight'],
                ['Min H (mm)', 'minStandHeight'],
                ['Max H (mm)', 'maxStandHeight'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="text-slate-400">
                {label}
                <input
                  type="number"
                  value={config.body[key]}
                  onChange={(e) =>
                    robot.updateConfig((p) => ({
                      ...p,
                      body: { ...p.body, [key]: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
                />
              </label>
            ))}
          </div>

          <label className="block font-mono text-[10px] text-slate-400">
            Default Action Transition Duration (ms)
            <input
              type="number"
              min={150}
              max={2500}
              step={50}
              value={config.transitionDurationMs}
              onChange={(e) =>
                robot.updateConfig((p) => ({
                  ...p,
                  transitionDurationMs: Number(e.target.value) || 650,
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-chassis-950 px-3 py-1.5 text-xs text-white"
            />
          </label>
        </div>

        {/* Safety & Power Settings */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-400" /> Safety & Watchdog Limits
          </h3>

          <label className="block font-mono text-[10px] text-slate-400">
            Max Servo Angular Speed (°/s)
            <input
              type="number"
              min={30}
              max={500}
              value={config.safety.maxServoSpeedDegPerSec}
              onChange={(e) =>
                robot.updateConfig((p) => ({
                  ...p,
                  safety: {
                    ...p.safety,
                    maxServoSpeedDegPerSec: Number(e.target.value) || 260,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-chassis-950 px-3 py-1.5 text-xs text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
            <label className="text-slate-400">
              Heartbeat Interval (ms)
              <input
                type="number"
                min={250}
                max={5000}
                step={250}
                value={config.safety.heartbeatIntervalMs}
                onChange={(e) =>
                  robot.updateConfig((p) => ({
                    ...p,
                    safety: {
                      ...p.safety,
                      heartbeatIntervalMs: Number(e.target.value) || 1000,
                    },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
              />
            </label>
            <label className="text-slate-400">
              WebSocket Timeout (ms)
              <input
                type="number"
                min={1000}
                max={15000}
                step={500}
                value={config.safety.wsTimeoutMs}
                onChange={(e) =>
                  robot.updateConfig((p) => ({
                    ...p,
                    safety: {
                      ...p.safety,
                      wsTimeoutMs: Number(e.target.value) || 3500,
                    },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
            <label className="text-slate-400">
              Batt Low (V)
              <input
                type="number"
                step={0.1}
                value={config.safety.batteryLowVoltage}
                onChange={(e) =>
                  robot.updateConfig((p) => ({
                    ...p,
                    safety: { ...p.safety, batteryLowVoltage: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
              />
            </label>
            <label className="text-slate-400">
              Batt Nom (V)
              <input
                type="number"
                step={0.1}
                value={config.safety.batteryNominalVoltage}
                onChange={(e) =>
                  robot.updateConfig((p) => ({
                    ...p,
                    safety: { ...p.safety, batteryNominalVoltage: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
              />
            </label>
            <label className="text-slate-400">
              Batt Full (V)
              <input
                type="number"
                step={0.1}
                value={config.safety.batteryFullVoltage}
                onChange={(e) =>
                  robot.updateConfig((p) => ({
                    ...p,
                    safety: { ...p.safety, batteryFullVoltage: Number(e.target.value) },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-chassis-950 px-2 py-1.5 text-xs text-white"
              />
            </label>
          </div>

          <div className="rounded-lg border border-slate-800 bg-chassis-900/80 p-3 text-[11px] leading-relaxed text-slate-400">
            All configuration changes are persisted locally in your browser via <code className="font-mono text-cyan-300">localStorage</code>. Press <kbd className="rounded border border-slate-600 px-1 font-mono text-[10px] text-white">Esc</kbd> anytime to trigger Emergency Stop.
          </div>
        </div>
      </div>
    </div>
  );
}
