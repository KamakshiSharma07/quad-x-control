import { AlertTriangle, Cpu, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { LEG_IDS, RobotActionType } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { RobotScene3D } from '../Robot3D/RobotScene3D';
import { MovementPanel } from '../MovementControls/MovementPanel';
import { ServoMonitorPanel } from '../ServoControls/ServoMonitorPanel';
import { BatteryWidget } from '../SensorPanel/BatteryWidget';
import { formatTime } from '../../utils/math';
import type { DashboardTabId } from './Sidebar';

const OVERVIEW_ACTIONS: { action: RobotActionType; label: string }[] = [
  { action: 'STAND', label: 'Stand' },
  { action: 'SIT', label: 'Sit' },
  { action: 'LIE_DOWN', label: 'Lie Down' },
  { action: 'STAND_UP', label: 'Stand Up' },
  { action: 'WALK', label: 'Walk' },
  { action: 'TROT', label: 'Trot' },
  { action: 'STOP', label: 'Stop' },
  { action: 'RESET', label: 'Reset' },
];

export function OverviewTab({
  robot,
  onNavigate,
}: {
  robot: RobotControllerHandle;
  onNavigate: (tab: DashboardTabId) => void;
}) {
  const { snapshot, connectionState, telemetry, estop, logs, config } = robot;

  return (
    <div className="space-y-4">
      {/* Error / E-Stop alert banner */}
      {(estop.active || snapshot.lastError) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            estop.active
              ? 'border-red-500/50 bg-red-950/40 text-red-200'
              : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="font-mono">
              {estop.active
                ? `EMERGENCY STOP ACTIVE (${estop.source}): ${estop.reason}`
                : snapshot.lastError}
            </span>
          </div>
          {estop.active && (
            <button
              type="button"
              onClick={robot.releaseEstop}
              className="rounded-lg bg-emerald-600 px-3 py-1 font-mono text-[10px] font-bold text-white hover:bg-emerald-500"
            >
              RESET
            </button>
          )}
        </div>
      )}

      {/* Top Main Grid: 3D Robot Centerpiece + Right Control Column */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          <RobotScene3D
            config={config}
            snapshot={snapshot}
            emergencyStopped={estop.active}
            heightClass="h-[440px]"
          />

          {/* Quick Action Strip */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-chassis-850/90 p-2.5 shadow-panel">
            <span className="px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Actions
            </span>
            {OVERVIEW_ACTIONS.map((a) => (
              <button
                key={a.action}
                type="button"
                disabled={estop.active}
                onClick={() => robot.triggerAction(a.action)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition disabled:opacity-40 ${
                  snapshot.activeAction === a.action
                    ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700/80 bg-chassis-900 text-slate-300 hover:border-cyan-500/40 hover:text-white'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <MovementPanel robot={robot} compact />
          <BatteryWidget robot={robot} />
        </div>
      </div>

      {/* Eight Servo Live Monitoring Panel */}
      <ServoMonitorPanel robot={robot} />

      {/* Bottom Summary Cards: IK Snapshot, ESP32 Link, System Log */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Compact 2-DOF IK Status Card */}
        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                2-DOF IK Engine
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ik')}
              className="font-mono text-[10px] text-cyan-400 hover:text-cyan-300"
            >
              OPEN →
            </button>
          </div>
          <div className="space-y-1.5 font-mono text-[11px]">
            {LEG_IDS.map((leg) => {
              const ik = snapshot.ikResults[leg];
              return (
                <div
                  key={leg}
                  className="flex items-center justify-between rounded-lg bg-chassis-900/80 px-2.5 py-1.5"
                >
                  <span className="font-bold text-white">{leg}</span>
                  <span className="text-slate-400 tabular-nums">
                    ({ik.target.x.toFixed(0)}, {ik.target.z.toFixed(0)}) mm
                  </span>
                  <span className="text-cyan-300 tabular-nums">
                    D={Number.isFinite(ik.D) ? ik.D.toFixed(2) : 'ERR'}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      ik.valid
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {ik.valid ? 'OK' : 'LIMIT'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ESP32 & Safety Summary Card */}
        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                ESP32 Link & Safety
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('connection')}
              className="font-mono text-[10px] text-cyan-400 hover:text-cyan-300"
            >
              CONFIGURE →
            </button>
          </div>
          <div className="space-y-2 font-mono text-[11px]">
            <div className="flex justify-between rounded-lg bg-chassis-900/80 px-2.5 py-1.5">
              <span className="text-slate-400">Status</span>
              <span
                className={
                  connectionState === 'CONNECTED'
                    ? 'font-bold text-emerald-300'
                    : 'font-bold text-slate-400'
                }
              >
                {connectionState}
              </span>
            </div>
            <div className="flex justify-between rounded-lg bg-chassis-900/80 px-2.5 py-1.5">
              <span className="text-slate-400">Endpoint</span>
              <span className="truncate pl-2 text-slate-200">{config.wsEndpoint}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-chassis-900/80 px-2.5 py-1.5">
              <span className="text-slate-400">Max Servo Speed</span>
              <span className="text-amber-300">{config.safety.maxServoSpeedDegPerSec}°/s</span>
            </div>
            <div className="flex justify-between rounded-lg bg-chassis-900/80 px-2.5 py-1.5">
              <span className="flex items-center gap-1 text-slate-400">
                <ShieldCheck className="h-3 w-3 text-emerald-400" /> Control Loop
              </span>
              <span className="text-cyan-300">{telemetry.loopHz} Hz</span>
            </div>
          </div>
        </div>

        {/* Event Log Card */}
        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-amber-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Controller Log
              </h3>
            </div>
            <button
              type="button"
              onClick={robot.clearLogs}
              className="font-mono text-[10px] text-slate-400 hover:text-slate-200"
            >
              CLEAR
            </button>
          </div>
          <div className="h-[132px] space-y-1 overflow-y-auto pr-1 font-mono text-[10px]">
            {logs.slice(0, 18).map((entry) => (
              <div key={entry.id} className="flex gap-2 leading-tight">
                <span className="shrink-0 text-slate-500">{formatTime(entry.timestamp)}</span>
                <span
                  className={`shrink-0 font-bold ${
                    entry.level === 'ERROR'
                      ? 'text-red-400'
                      : entry.level === 'WARN'
                        ? 'text-amber-400'
                        : 'text-cyan-400'
                  }`}
                >
                  [{entry.source}]
                </span>
                <span className="truncate text-slate-300">{entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
