import { useState } from 'react';
import { Plug, PlugZap, ShieldAlert, Terminal, Wifi, WifiOff } from 'lucide-react';
import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { ProtocolDocs } from './ProtocolDocs';
import { formatTime } from '../../utils/math';

export function ConnectionTab({ robot }: { robot: RobotControllerHandle }) {
  const {
    config,
    connectionState,
    connectionDetail,
    operatingMode,
    latencyMs,
    txPacketsPerSec,
    logs,
  } = robot;
  const [endpointInput, setEndpointInput] = useState(config.wsEndpoint);

  const isConnected = connectionState === 'CONNECTED';
  const isConnecting = connectionState === 'CONNECTING';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">ESP32 WebSocket Connection</h2>
        <p className="text-xs text-slate-400">
          Honest hardware link manager. Simulation mode operates independently when the ESP32 is offline — hardware mode only engages on an active WebSocket connection.
        </p>
      </div>

      {/* Connection Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isConnected ? (
                <Wifi className="h-5 w-5 text-emerald-400" />
              ) : (
                <WifiOff className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <div className="font-mono text-sm font-bold text-white">
                  STATUS: {connectionState}
                </div>
                <div className="text-[11px] text-slate-400">{connectionDetail}</div>
              </div>
            </div>
            <div className="flex gap-2 font-mono text-[10px]">
              <span className="rounded bg-chassis-900 px-2 py-1 text-slate-300">
                RTT: {latencyMs !== null ? `${latencyMs} ms` : '—'}
              </span>
              <span className="rounded bg-chassis-900 px-2 py-1 text-cyan-300">
                TX: {txPacketsPerSec} pkt/s
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={endpointInput}
              onChange={(e) => setEndpointInput(e.target.value)}
              placeholder="ws://192.168.4.1:81"
              className="flex-1 rounded-lg border border-slate-700 bg-chassis-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            {isConnected || isConnecting ? (
              <button
                type="button"
                onClick={robot.disconnectESP32}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 font-mono text-xs font-bold text-white hover:bg-red-500"
              >
                <PlugZap className="h-4 w-4" /> DISCONNECT
              </button>
            ) : (
              <button
                type="button"
                onClick={() => robot.connectESP32(endpointInput)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 font-mono text-xs font-bold text-white hover:bg-cyan-500"
              >
                <Plug className="h-4 w-4" /> CONNECT
              </button>
            )}
          </div>

          {/* Operating Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-chassis-900/90 p-3">
            <div>
              <div className="font-mono text-xs font-bold text-white">Control Mode</div>
              <div className="text-[11px] text-slate-400">
                Switch to HARDWARE only after verifying physical E-Stop and servo zero offsets.
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => robot.setOperatingMode('SIMULATION')}
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                  operatingMode === 'SIMULATION'
                    ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                SIMULATION
              </button>
              <button
                type="button"
                disabled={!isConnected}
                onClick={() => robot.setOperatingMode('HARDWARE')}
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  operatingMode === 'HARDWARE'
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
                title={!isConnected ? 'Connect to ESP32 first' : 'Stream commands to ESP32'}
              >
                HARDWARE
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Safety reminder: Always keep an independent physical Emergency Stop switch wired to cut servo rail power (reference template provided at{' '}
              <code className="rounded bg-black/30 px-1 font-mono text-amber-100">
                esp32_firmware/quad_x_esp32.ino
              </code>
              ).
            </span>
          </div>
        </div>

        {/* Live Console Log */}
        <div className="flex flex-col rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel lg:col-span-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
              <Terminal className="h-4 w-4 text-cyan-400" /> Event & Packet Log
            </h3>
            <button
              type="button"
              onClick={robot.clearLogs}
              className="font-mono text-[10px] text-slate-400 hover:text-white"
            >
              CLEAR
            </button>
          </div>
          <div className="h-56 flex-1 space-y-1 overflow-y-auto rounded-lg bg-chassis-950 p-2.5 font-mono text-[10px]">
            {logs.length === 0 ? (
              <div className="text-slate-600">No events logged.</div>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="flex gap-2 leading-snug">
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
                  <span className="text-slate-300">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Protocol Docs */}
      <ProtocolDocs />
    </div>
  );
}
