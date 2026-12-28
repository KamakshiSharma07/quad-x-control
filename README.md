# QUAD-X | 8-DOF Quadruped Robot Control System

A complete, interactive web-based robotics control dashboard and real-time 2-DOF simulation engine designed **strictly** for an **8-DOF (4 legs × 2 joints: HIP + KNEE)** ESP32 quadruped robot dog.

> **Hardware Architecture Guarantee:** Zero 12-DOF assumptions, zero third hip roll/abduction joints, honest ESP32 connection state (never fake-connected), and genuine planar 2-link Inverse Kinematics.

## Tech Stack
- **React 18 + TypeScript + Vite**
- **Tailwind CSS** (futuristic dark graphite HUD)
- **Three.js / React Three Fiber / Drei** (interactive 3D robot driven directly by calculated joint angles)
- **Framer Motion** (smooth view transitions)
- **Recharts** (live battery, current, pitch & roll telemetry)
- **Native WebSocket** (configurable ESP32 endpoint, default `ws://192.168.4.1:81`)
- **Vitest** (robotics kinematics, gait, motion & safety unit tests)

## Features (10 Dashboard Tabs)
1. **Overview** — 3D robot centerpiece, quick movement & action strip, battery widget, 8-servo live monitor, IK diagnostics, ESP32 status, and event log.
2. **Movement Control** — Press-and-hold & latch modes, Forward/Backward/Turn Left/Turn Right (differential skid-steer), honest `N/A` indicator on unsupported lateral strafe, body posture controls (Up/Down, Shift, Pitch Tilt), and 10 coordinated actions.
3. **3D Robot Simulation** — Front/Rear/Side/Top/ISO camera presets, orbit/zoom, live hip & knee angle labels, stance/swing foot indicators, and click-to-highlight leg inspection.
4. **Inverse Kinematics** — Interactive 2D sagittal-plane diagram with click-to-target, exact cosine-law 2-link IK equation readouts (`D`, `q1`, `q2`), rad/deg toggle, knee bend direction (`backward` / `forward`), reachability & mechanical limit rejection.
5. **Knee & Hip Control** — Independent 4-knee angle cards plus sliders for all 8 servo motors showing current, target, math angle, PWM µs, and limit enforcement.
6. **Walking & Gait Settings** — Phase-based scheduler for **Crawl**, **Trot**, **Pace**, and **Static Walk** with live phase timeline visualizer and sliders for frequency, speed, step length, step height, duty factor, and per-leg phase offsets.
7. **Servo Calibration** — Configurable link lengths (`L1`, `L2`), hip mount positions, knee bend direction, GPIO pin numbers, mirrored direction (`+1 / -1`), zero trim offsets, home math angles, and mechanical limits (persisted to `localStorage`).
8. **Sensors** — Live/simulated battery voltage, current draw, power, IMU orientation (roll/pitch/yaw/accel), ESP32 temperature, RSSI, and Recharts time-series graphs.
9. **ESP32 Connection** — Connect/disconnect configurable WebSocket endpoint, `SIMULATION` vs `HARDWARE` mode gate, heartbeat RTT & packet rate, event console, and full JSON protocol docs.
10. **Settings** — Chassis geometry, standing height envelope, default transition duration, max servo angular velocity limit, heartbeat/timeout watchdogs, and battery voltage thresholds.

## Running in VS Code

1. Open the project folder in VS Code:
   ```
   C:\Users\kamak\.gemini\antigravity\scratch\quad-x-control
   ```
2. Open the VS Code integrated terminal (`Ctrl + ~`) and run:
   ```powershell
   npm install
   npm run dev
   ```
3. Open the local URL shown in the terminal (default `http://localhost:5173`).

### Useful Commands
- `npm run dev` — Start Vite development server
- `npm run test` — Run all robotics unit tests via Vitest
- `npm run typecheck` — Run strict TypeScript check (`tsc --noEmit`)
- `npm run build` — Typecheck and build production bundle to `dist/`
- `npm run preview` — Preview the production build locally

## ESP32 Firmware Template
A companion reference sketch is included at [`esp32_firmware/quad_x_esp32.ino`](esp32_firmware/quad_x_esp32.ino), supporting:
- Wi-Fi SoftAP (`192.168.4.1`) & WebSocket server on port `81`
- 8-servo control (`ESP32Servo`) with mechanical range clamping
- Hardware Emergency Stop pin (cuts servo rail power via relay/MOSFET)
- Heartbeat watchdog auto-stop on link loss
- Live JSON telemetry (`batteryVoltage`, `servos`, `wifiRssiDbm`, `uptimeSec`)
