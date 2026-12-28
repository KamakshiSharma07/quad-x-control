import { ConnectionState, EightServoAngles } from '../../types/robotics';
import {
  InboundESP32Message,
  OutboundESP32Message,
  createEstopPacket,
  createPingPacket,
  createServoPacket,
  parseInboundMessage,
} from './communicationProtocol';

export interface ESP32ConnectionCallbacks {
  onStateChange: (state: ConnectionState, detail?: string) => void;
  onMessage: (msg: InboundESP32Message) => void;
  onLog: (level: 'INFO' | 'WARN' | 'ERROR' | 'TX' | 'RX', message: string) => void;
  onLatencyUpdate: (latencyMs: number | null) => void;
  onTimeout: () => void;
}

/**
 * Genuine WebSocket transport layer for ESP32 (default ws://192.168.4.1:81).
 * NEVER simulates a fake connection: reports CONNECTED strictly when WebSocket.OPEN fires.
 */
export class ESP32Connection {
  private ws: WebSocket | null = null;
  private endpoint = 'ws://192.168.4.1:81';
  private state: ConnectionState = 'DISCONNECTED';
  private callbacks: ESP32ConnectionCallbacks;
  private seq = 0;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private timeoutTimer: ReturnType<typeof setInterval> | null = null;
  private lastRxTime = 0;
  private lastPingTime = 0;
  private heartbeatIntervalMs = 1000;
  private wsTimeoutMs = 3500;

  constructor(callbacks: ESP32ConnectionCallbacks) {
    this.callbacks = callbacks;
  }

  public getState(): ConnectionState {
    return this.state;
  }

  public getEndpoint(): string {
    return this.endpoint;
  }

  public setTiming(heartbeatIntervalMs: number, wsTimeoutMs: number): void {
    this.heartbeatIntervalMs = Math.max(250, heartbeatIntervalMs);
    this.wsTimeoutMs = Math.max(1000, wsTimeoutMs);
  }

  private setState(next: ConnectionState, detail?: string): void {
    this.state = next;
    this.callbacks.onStateChange(next, detail);
  }

  public connect(endpoint: string): void {
    const trimmed = endpoint.trim();
    if (!trimmed.startsWith('ws://') && !trimmed.startsWith('wss://')) {
      this.setState('ERROR', 'Endpoint must start with ws:// or wss://');
      this.callbacks.onLog('ERROR', `Invalid WebSocket URL: ${trimmed}`);
      return;
    }

    this.disconnect(true);
    this.endpoint = trimmed;
    this.setState('CONNECTING', trimmed);
    this.callbacks.onLog('INFO', `Opening WebSocket to ${trimmed}...`);

    try {
      const socket = new WebSocket(trimmed);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.lastRxTime = Date.now();
        this.setState('CONNECTED', trimmed);
        this.callbacks.onLog('INFO', `Connected to ESP32 at ${trimmed}`);
        this.startTimers();
      };

      socket.onmessage = (event) => {
        if (this.ws !== socket) return;
        this.lastRxTime = Date.now();
        const raw = typeof event.data === 'string' ? event.data : '';
        const parsed = parseInboundMessage(raw);
        if (!parsed) {
          this.callbacks.onLog('WARN', `Ignored malformed frame: ${raw.slice(0, 120)}`);
          return;
        }
        if (parsed.type === 'PONG' && this.lastPingTime > 0) {
          this.callbacks.onLatencyUpdate(Date.now() - this.lastPingTime);
        }
        this.callbacks.onMessage(parsed);
      };

      socket.onerror = () => {
        if (this.ws !== socket) return;
        this.callbacks.onLog(
          'ERROR',
          `WebSocket error on ${trimmed}. Ensure ESP32 AP/Wi-Fi is reachable.`
        );
        this.setState('ERROR', 'Connection failed — check ESP32 Wi-Fi & endpoint.');
      };

      socket.onclose = (event) => {
        if (this.ws !== socket) return;
        this.stopTimers();
        this.ws = null;
        this.callbacks.onLatencyUpdate(null);
        if (this.state !== 'ERROR') {
          this.setState('DISCONNECTED', `Closed (code ${event.code})`);
        }
        this.callbacks.onLog('WARN', `ESP32 disconnected (code ${event.code}).`);
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.setState('ERROR', msg);
      this.callbacks.onLog('ERROR', `WebSocket open threw: ${msg}`);
    }
  }

  public disconnect(silent = false): void {
    this.stopTimers();
    this.callbacks.onLatencyUpdate(null);
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      try {
        socket.close(1000, 'Client disconnect');
      } catch {
        // Ignore close errors
      }
    }
    if (!silent) {
      this.setState('DISCONNECTED', 'Disconnected by operator');
      this.callbacks.onLog('INFO', 'Disconnected from ESP32.');
    }
  }

  public send(payload: OutboundESP32Message): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onLog('ERROR', `TX failed: ${msg}`);
      return false;
    }
  }

  public sendServos(servos: EightServoAngles): boolean {
    this.seq = (this.seq + 1) % 1000000;
    return this.send(createServoPacket(servos, this.seq));
  }

  public sendEstop(active: boolean, reason?: string): boolean {
    const ok = this.send(createEstopPacket(active, reason));
    if (ok) {
      this.callbacks.onLog(
        active ? 'WARN' : 'INFO',
        `TX ESTOP=${String(active)}${reason ? ` (${reason})` : ''}`
      );
    }
    return ok;
  }

  private startTimers(): void {
    this.stopTimers();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.lastPingTime = Date.now();
        this.send(createPingPacket());
      }
    }, this.heartbeatIntervalMs);

    this.timeoutTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const silentFor = Date.now() - this.lastRxTime;
      if (silentFor > this.wsTimeoutMs) {
        this.callbacks.onLog(
          'ERROR',
          `ESP32 heartbeat timeout (${silentFor} ms without response).`
        );
        this.callbacks.onTimeout();
        this.disconnect(true);
        this.setState('ERROR', `Heartbeat timeout (${Math.round(silentFor / 1000)}s)`);
      }
    }, 500);
  }

  private stopTimers(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.timeoutTimer) {
      clearInterval(this.timeoutTimer);
      this.timeoutTimer = null;
    }
  }
}
