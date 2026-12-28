import {
  Activity,
  Battery,
  BatteryLow,
  Cpu,
  Menu,
  OctagonAlert,
  Play,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { RobotControllerHandle } from '../../hooks/useRobotController';

interface HeaderBarProps {
  robot: RobotControllerHandle;
  onToggleMobileNav: () => void;
}

export function HeaderBar({ robot, onToggleMobileNav }: HeaderBarProps) {
  const {
    operatingMode,
    connectionState,
    estop,
    telemetry,
    config,
    snapshot,
  } = robot;

  const isLowBatt = telemetry.batteryVoltage <= config.safety.batteryLowVoltage + 0.25;

  const connColor =
    connectionState === 'CONNECTED'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : connectionState === 'CONNECTING'
        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
        : connectionState === 'ERROR'
          ? 'border-red-500/40 bg-red-500/15 text-red-300'
          : 'border-slate-700 bg-slate-800/70 text-slate-400';

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800/90 bg-[#090e17]/95 px-3 backdrop-blur-md lg:px-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800 lg:hidden"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-glow-cyan">
            <Cpu className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold tracking-wider text-white">
                QUAD-X
              </span>
              <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-300">
                8-DOF · 2/LEG
              </span>
            </div>
            <div className="hidden text-[10px] text-slate-400 sm:block">
              Quadruped Robotics Control Deck · ESP32
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry Pills */}
      <div className="flex items-center gap-2">
        {/* Operating Mode */}
        <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/80 bg-chassis-850 px-2.5 py-1 font-mono text-[10px] md:flex">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-slate-400">MODE</span>
          <span
            className={`font-semibold ${
              operatingMode === 'HARDWARE' ? 'text-amber-300' : 'text-cyan-300'
            }`}
          >
            {operatingMode}
          </span>
        </div>

        {/* Active Gait/State */}
        <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/80 bg-chassis-850 px-2.5 py-1 font-mono text-[10px] xl:flex">
          <span className="text-slate-400">STATE</span>
          <span className="font-semibold text-white">
            {estop.active
              ? 'LOCKED'
              : snapshot.isWalking
                ? `${snapshot.activeGait}`
                : snapshot.activeAction}
          </span>
        </div>

        {/* Battery */}
        <div
          className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] tabular-nums sm:flex ${
            isLowBatt
              ? 'border-red-500/40 bg-red-500/10 text-red-300'
              : 'border-slate-700/80 bg-chassis-850 text-slate-200'
          }`}
          title={
            telemetry.source === 'SIMULATED'
              ? 'Simulated battery reading (connect ESP32 for real ADC voltage)'
              : 'Live ESP32 battery ADC telemetry'
          }
        >
          {isLowBatt ? (
            <BatteryLow className="h-3.5 w-3.5 text-red-400" />
          ) : (
            <Battery className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{telemetry.batteryVoltage.toFixed(2)}V</span>
          <span className="text-slate-400">({telemetry.batteryPercent}%)</span>
          {telemetry.source === 'SIMULATED' && (
            <span className="rounded bg-slate-700/80 px-1 text-[8px] text-slate-300">SIM</span>
          )}
        </div>

        {/* ESP32 Connection Status (Never fake-connected) */}
        <div
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold ${connColor}`}
        >
          {connectionState === 'CONNECTED' ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">ESP32:</span>
          <span>{connectionState}</span>
        </div>

        {/* Emergency Stop / Reset */}
        {estop.active ? (
          <button
            type="button"
            onClick={robot.releaseEstop}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-500/60 bg-emerald-600/90 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-white shadow transition hover:bg-emerald-500"
          >
            <Play className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">RESET E-STOP</span>
            <span className="sm:hidden">RESET</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => robot.engageEstop('Operator pressed Emergency Stop button', 'UI')}
            className="flex items-center gap-1.5 rounded-lg border border-red-400/60 bg-red-600 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-white shadow-glow-crimson transition hover:bg-red-500 active:scale-95"
            title="Emergency Stop (Shortcut: Escape)"
          >
            <OctagonAlert className="h-4 w-4" />
            <span>E-STOP</span>
          </button>
        )}
      </div>
    </header>
  );
}
