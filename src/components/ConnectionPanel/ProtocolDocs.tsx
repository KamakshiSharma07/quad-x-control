import { PROTOCOL_EXAMPLES, PROTOCOL_VERSION } from '../../robotics/hardware/communicationProtocol';

export function ProtocolDocs() {
  const sections = [
    {
      title: 'TX → ESP32: 8-Servo Target Frame (SET_SERVOS)',
      body: PROTOCOL_EXAMPLES.setServos,
    },
    {
      title: 'RX ← ESP32: Telemetry & Feedback (TELEMETRY)',
      body: PROTOCOL_EXAMPLES.telemetry,
    },
    {
      title: 'TX → ESP32: Emergency Stop (ESTOP)',
      body: PROTOCOL_EXAMPLES.estop,
    },
    {
      title: 'Heartbeat Keepalive (PING / PONG)',
      body: PROTOCOL_EXAMPLES.ping,
    },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          WebSocket JSON Protocol Specification
        </h3>
        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
          v{PROTOCOL_VERSION}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {sections.map((sec) => (
          <div key={sec.title} className="rounded-lg border border-slate-800 bg-chassis-950 p-3">
            <div className="mb-1.5 font-mono text-[10px] font-semibold text-cyan-300">
              {sec.title}
            </div>
            <pre className="max-h-52 overflow-auto font-mono text-[10px] leading-relaxed text-slate-300">
              {sec.body}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
