import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Info,
  RotateCcw,
  RotateCw,
  Square,
} from 'lucide-react';
import { GaitType, MovementCommand, RobotActionType } from '../../types/robotics';
import type { RobotControllerHandle } from '../../hooks/useRobotController';

const GAIT_BUTTONS: { id: GaitType; label: string; hint: string }[] = [
  { id: 'CRAWL', label: 'Crawl', hint: '1 leg swings' },
  { id: 'TROT', label: 'Trot', hint: 'FL+RR / FR+RL' },
  { id: 'PACE', label: 'Pace', hint: 'L / R pairs' },
  { id: 'STATIC_WALK', label: 'Static', hint: 'Slow dwell' },
];

const ACTION_BUTTONS: { action: RobotActionType; label: string }[] = [
  { action: 'STAND', label: 'Stand' },
  { action: 'SIT', label: 'Sit' },
  { action: 'LIE_DOWN', label: 'Lie Down' },
  { action: 'STAND_UP', label: 'Stand Up' },
  { action: 'WALK', label: 'Walk' },
  { action: 'TROT', label: 'Trot' },
  { action: 'TURN_LEFT', label: 'Turn Left' },
  { action: 'TURN_RIGHT', label: 'Turn Right' },
  { action: 'STOP', label: 'Stop' },
  { action: 'RESET', label: 'Reset' },
];

export function MovementPanel({
  robot,
  compact = false,
}: {
  robot: RobotControllerHandle;
  compact?: boolean;
}) {
  const { snapshot, gaitConfigs, estop } = robot;
  const activeGaitCfg = gaitConfigs[snapshot.activeGait];
  const [holdMode, setHoldMode] = useState(true);
  const [strafeNotice, setStrafeNotice] = useState<string | null>(null);

  const startCmd = (cmd: MovementCommand) => {
    setStrafeNotice(null);
    robot.setMovementCommand(cmd);
  };

  const endCmd = () => {
    if (holdMode) {
      robot.setMovementCommand('STOP');
    }
  };

  const bindHold = (cmd: MovementCommand) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      if (!estop.active) startCmd(cmd);
    },
    onPointerUp: () => {
      if (!estop.active) endCmd();
    },
    onPointerLeave: () => {
      if (!estop.active && holdMode && snapshot.movementCommand === cmd) endCmd();
    },
    onPointerCancel: () => {
      if (!estop.active) endCmd();
    },
  });

  const handleUnsupportedStrafe = (dir: 'Left' | 'Right') => {
    setStrafeNotice(
      `Direct lateral strafe (${dir}) is mechanically unsupported on an 8-DOF quadruped because legs have no 3rd hip roll/abduction joint. Use Turn Left / Turn Right for differential skid-steer rotation.`
    );
    robot.addLog(
      'WARN',
      '2-DOF',
      `Blocked unsupported lateral strafe (${dir}) — no hip abduction joint on 8-DOF hardware.`
    );
  };

  const dirBtnClass = (active: boolean) =>
    `flex flex-col items-center justify-center rounded-xl border p-2.5 text-[11px] font-semibold transition select-none touch-none disabled:opacity-40 ${
      active
        ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200 shadow-glow-cyan'
        : 'border-slate-700/80 bg-chassis-900 text-slate-200 hover:border-cyan-500/40 hover:bg-chassis-800 active:scale-95'
    }`;

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-chassis-850/90 p-4 shadow-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Movement & Gait Control
          </h3>
          <p className="text-[11px] text-slate-400">
            {holdMode ? 'Press-and-hold to move, release to stop' : 'Latch mode (press Stop to halt)'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setHoldMode((v) => !v)}
          className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition ${
            holdMode
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
          }`}
        >
          {holdMode ? 'HOLD MODE' : 'LATCH MODE'}
        </button>
      </div>

      {/* Gait Selector */}
      <div className="grid grid-cols-4 gap-1.5">
        {GAIT_BUTTONS.map((g) => (
          <button
            key={g.id}
            type="button"
            disabled={estop.active}
            onClick={() => robot.setActiveGait(g.id)}
            className={`rounded-lg border px-2 py-1.5 text-center transition disabled:opacity-40 ${
              snapshot.activeGait === g.id
                ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-800 bg-chassis-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <div className="font-mono text-[11px] font-bold">{g.label}</div>
            {!compact && <div className="text-[9px] text-slate-400">{g.hint}</div>}
          </button>
        ))}
      </div>

      {/* Directional Pad */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={estop.active}
          className={dirBtnClass(snapshot.movementCommand === 'TURN_LEFT')}
          {...bindHold('TURN_LEFT')}
        >
          <RotateCcw className="h-4 w-4" />
          <span className="mt-1 font-mono text-[10px]">Turn L</span>
        </button>

        <button
          type="button"
          disabled={estop.active}
          className={dirBtnClass(snapshot.movementCommand === 'FORWARD')}
          {...bindHold('FORWARD')}
        >
          <ArrowUp className="h-4 w-4" />
          <span className="mt-1 font-mono text-[10px]">Forward</span>
        </button>

        <button
          type="button"
          disabled={estop.active}
          className={dirBtnClass(snapshot.movementCommand === 'TURN_RIGHT')}
          {...bindHold('TURN_RIGHT')}
        >
          <RotateCw className="h-4 w-4" />
          <span className="mt-1 font-mono text-[10px]">Turn R</span>
        </button>

        {/* Left (mechanically unsupported on 2-DOF legs — honestly labeled!) */}
        <button
          type="button"
          onClick={() => handleUnsupportedStrafe('Left')}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-chassis-950/60 p-2 text-slate-500 transition hover:border-amber-500/40 hover:text-amber-300"
          title="Lateral strafing requires a 3rd hip abduction joint (12-DOF)"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="mt-0.5 font-mono text-[9px]">Left · N/A</span>
        </button>

        <button
          type="button"
          disabled={estop.active}
          onClick={() => robot.setMovementCommand('STOP')}
          className="flex flex-col items-center justify-center rounded-xl border border-red-500/40 bg-red-500/15 p-2.5 text-red-300 transition hover:bg-red-500/25 disabled:opacity-40"
        >
          <Square className="h-4 w-4 fill-current" />
          <span className="mt-1 font-mono text-[10px] font-bold">STOP</span>
        </button>

        <button
          type="button"
          onClick={() => handleUnsupportedStrafe('Right')}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-chassis-950/60 p-2 text-slate-500 transition hover:border-amber-500/40 hover:text-amber-300"
          title="Lateral strafing requires a 3rd hip abduction joint (12-DOF)"
        >
          <ArrowRight className="h-4 w-4" />
          <span className="mt-0.5 font-mono text-[9px]">Right · N/A</span>
        </button>

        <div className="col-span-1 flex items-center justify-center rounded-xl border border-slate-800/60 bg-chassis-950/40 px-2 font-mono text-[9px] text-slate-500">
          2-DOF PLANE
        </div>

        <button
          type="button"
          disabled={estop.active}
          className={dirBtnClass(snapshot.movementCommand === 'BACKWARD')}
          {...bindHold('BACKWARD')}
        >
          <ArrowDown className="h-4 w-4" />
          <span className="mt-1 font-mono text-[10px]">Backward</span>
        </button>

        <div className="col-span-1 flex items-center justify-center rounded-xl border border-slate-800/60 bg-chassis-950/40 px-2 font-mono text-[9px] text-slate-500">
          SKID TURN
        </div>
      </div>

      {strafeNotice && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{strafeNotice}</span>
        </div>
      )}

      {/* Sliders: Speed, Step Length, Step Height */}
      <div className="space-y-2.5 border-t border-slate-800/80 pt-3">
        <div>
          <div className="mb-1 flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">SPEED</span>
            <span className="text-cyan-300">{activeGaitCfg.speedMultiplier.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={2.0}
            step={0.05}
            value={activeGaitCfg.speedMultiplier}
            onChange={(e) =>
              robot.updateGaitConfig(snapshot.activeGait, {
                speedMultiplier: parseFloat(e.target.value),
              })
            }
            className="robo-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">STEP LENGTH</span>
            <span className="text-cyan-300">{activeGaitCfg.stepLengthMm.toFixed(0)} mm</span>
          </div>
          <input
            type="range"
            min={15}
            max={80}
            step={1}
            value={activeGaitCfg.stepLengthMm}
            onChange={(e) =>
              robot.updateGaitConfig(snapshot.activeGait, {
                stepLengthMm: parseFloat(e.target.value),
              })
            }
            className="robo-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">STEP HEIGHT</span>
            <span className="text-amber-300">{activeGaitCfg.stepHeightMm.toFixed(0)} mm</span>
          </div>
          <input
            type="range"
            min={8}
            max={50}
            step={1}
            value={activeGaitCfg.stepHeightMm}
            onChange={(e) =>
              robot.updateGaitConfig(snapshot.activeGait, {
                stepHeightMm: parseFloat(e.target.value),
              })
            }
            className="robo-slider robo-slider-amber w-full"
          />
        </div>
      </div>

      {/* Body Posture Controls */}
      <div className="border-t border-slate-800/80 pt-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Body Posture (Sagittal 2-DOF)
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ heightDeltaMm: snapshot.bodyOffsets.heightDeltaMm + 10 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Body Up
          </button>
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ shiftXMm: snapshot.bodyOffsets.shiftXMm + 8 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Shift Fwd
          </button>
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ pitchDeg: snapshot.bodyOffsets.pitchDeg - 4 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Tilt Fwd
          </button>
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ heightDeltaMm: snapshot.bodyOffsets.heightDeltaMm - 10 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Body Down
          </button>
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ shiftXMm: snapshot.bodyOffsets.shiftXMm - 8 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Shift Back
          </button>
          <button
            type="button"
            disabled={estop.active}
            onClick={() =>
              robot.setBodyOffsets({ pitchDeg: snapshot.bodyOffsets.pitchDeg + 4 })
            }
            className="rounded-lg border border-slate-700/80 bg-chassis-900 px-2 py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-500/40 disabled:opacity-40"
          >
            Tilt Back
          </button>
        </div>
      </div>

      {/* Quick Basic Actions */}
      {!compact && (
        <div className="border-t border-slate-800/80 pt-3">
          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Coordinated Actions (10)
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {ACTION_BUTTONS.map((btn) => (
              <button
                key={btn.action}
                type="button"
                disabled={estop.active}
                onClick={() => robot.triggerAction(btn.action)}
                className={`rounded-lg border px-2 py-2 font-mono text-[11px] font-medium transition disabled:opacity-40 ${
                  snapshot.activeAction === btn.action
                    ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700/80 bg-chassis-900 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
