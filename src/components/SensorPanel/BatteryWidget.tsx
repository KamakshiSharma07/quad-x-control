import { Battery, BatteryCharging, Zap } from 'lucide-react';
import type { RobotControllerHandle } from '../../hooks/useRobotController';

export function BatteryWidget({ robot }: { robot: RobotControllerHandle }) {
  const { telemetry, config } = robot;
  const { batteryVoltage, batteryPercent, currentDrawAmps, source } = telemetry;
  const isLow = batteryVoltage <= config.safety.batteryLowVoltage + 0.25;
  const watts = batteryVoltage * currentDrawAmps;

  return (
    <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isLow ? (
            <Battery className="h-4 w-4 text-red-400" />
          ) : (
            <BatteryCharging className="h-4 w-4 text-emerald-400" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Power & Battery
          </span>
        </div>
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
            source === 'ESP32'
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          {source === 'ESP32' ? 'LIVE ADC' : 'SIMULATED'}
        </span>
      </div>

      <div className="flex items-baseline justify-between font-mono tabular-nums">
        <div className="text-2xl font-bold text-white">
          {batteryVoltage.toFixed(2)}
          <span className="ml-1 text-xs font-normal text-slate-400">V</span>
        </div>
        <div
          className={`text-sm font-bold ${
            isLow ? 'text-red-400' : batteryPercent > 40 ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {batteryPercent}%
        </div>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isLow ? 'bg-red-500' : batteryPercent > 40 ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
          style={{ width: `${batteryPercent}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
        <div className="rounded-lg bg-chassis-900/90 px-2.5 py-1.5">
          <div className="text-[9px] text-slate-500">CURRENT</div>
          <div className="font-semibold text-cyan-300">{currentDrawAmps.toFixed(2)} A</div>
        </div>
        <div className="rounded-lg bg-chassis-900/90 px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[9px] text-slate-500">
            <Zap className="h-2.5 w-2.5" /> POWER
          </div>
          <div className="font-semibold text-amber-300">{watts.toFixed(1)} W</div>
        </div>
      </div>

      <div className="mt-2 flex justify-between font-mono text-[9px] text-slate-500">
        <span>LOW {config.safety.batteryLowVoltage.toFixed(1)}V</span>
        <span>NOM {config.safety.batteryNominalVoltage.toFixed(1)}V</span>
        <span>FULL {config.safety.batteryFullVoltage.toFixed(1)}V</span>
      </div>
    </div>
  );
}
