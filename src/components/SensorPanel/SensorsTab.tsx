import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Cpu, Thermometer, Wifi } from 'lucide-react';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { BatteryWidget } from './BatteryWidget';

export function SensorsTab({ robot }: { robot: RobotControllerHandle }) {
  const { telemetry, telemetryHistory } = robot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white">Sensors & Live Telemetry</h2>
          <p className="text-xs text-slate-400">
            Battery voltage, servo rail current draw, IMU orientation (MPU6050 if installed), and ESP32 health charts.
          </p>
        </div>
        <span
          className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold ${
            telemetry.source === 'ESP32'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-slate-700 bg-chassis-850 text-slate-400'
          }`}
        >
          SOURCE: {telemetry.source === 'ESP32' ? 'LIVE ESP32 TELEMETRY' : 'SIMULATION MODEL'}
        </span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <BatteryWidget robot={robot} />

        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <Activity className="h-4 w-4 text-cyan-400" /> IMU Orientation
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-center tabular-nums">
            <div className="rounded-lg bg-chassis-900 p-2">
              <div className="text-[9px] text-slate-500">ROLL</div>
              <div className="text-sm font-bold text-cyan-300">{telemetry.imu.rollDeg.toFixed(1)}°</div>
            </div>
            <div className="rounded-lg bg-chassis-900 p-2">
              <div className="text-[9px] text-slate-500">PITCH</div>
              <div className="text-sm font-bold text-amber-300">{telemetry.imu.pitchDeg.toFixed(1)}°</div>
            </div>
            <div className="rounded-lg bg-chassis-900 p-2">
              <div className="text-[9px] text-slate-500">YAW</div>
              <div className="text-sm font-bold text-slate-200">{telemetry.imu.yawDeg.toFixed(1)}°</div>
            </div>
          </div>
          <div className="mt-2 font-mono text-[10px] text-slate-500">
            ACC ({telemetry.imu.accelX.toFixed(2)}, {telemetry.imu.accelY.toFixed(2)}, {telemetry.imu.accelZ.toFixed(2)}) m/s²
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <Thermometer className="h-4 w-4 text-amber-400" /> ESP32 Core
          </div>
          <div className="font-mono text-2xl font-bold text-white tabular-nums">
            {telemetry.esp32TempC !== null ? `${telemetry.esp32TempC.toFixed(1)}°C` : 'N/A'}
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <Cpu className="h-3 w-3" /> Loop {telemetry.loopHz} Hz
            </span>
            <span>Uptime {telemetry.uptimeSec}s</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <Wifi className="h-4 w-4 text-emerald-400" /> Signal & Link
          </div>
          <div className="font-mono text-2xl font-bold text-white tabular-nums">
            {telemetry.wifiRssiDbm !== null ? `${telemetry.wifiRssiDbm} dBm` : 'NO LINK'}
          </div>
          <div className="mt-2 font-mono text-[10px] text-slate-400">
            {robot.latencyMs !== null ? `Ping RTT: ${robot.latencyMs} ms` : 'Connect ESP32 for live RSSI'}
          </div>
        </div>
      </div>

      {/* Live Recharts Graphs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-200">
            Battery Voltage (V) & Current Draw (A)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetryHistory}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1018',
                    borderColor: '#1e293b',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="voltage"
                  stroke="#10b981"
                  fill="rgba(16,185,129,0.18)"
                  name="Voltage (V)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="current"
                  stroke="#06b6d4"
                  fill="rgba(6,182,212,0.16)"
                  name="Current (A)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-200">
            Chassis Pitch & Roll (deg)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryHistory}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} domain={[-25, 25]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1018',
                    borderColor: '#1e293b',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="pitch"
                  stroke="#f59e0b"
                  dot={false}
                  strokeWidth={2}
                  name="Pitch (°)"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="roll"
                  stroke="#22d3ee"
                  dot={false}
                  strokeWidth={2}
                  name="Roll (°)"
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
