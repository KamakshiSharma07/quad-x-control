import type { RobotControllerHandle } from '../../hooks/useRobotController';
import { RobotScene3D } from '../Robot3D/RobotScene3D';
import { MovementPanel } from './MovementPanel';
import { ServoMonitorPanel } from '../ServoControls/ServoMonitorPanel';

export function MovementTab({ robot }: { robot: RobotControllerHandle }) {
  const { config, snapshot, estop } = robot;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Movement Control</h2>
        <p className="text-xs text-slate-400">
          Coordinated 4-leg locomotion and sagittal-plane body posture control. Differential stride turning replaces lateral hip roll.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <MovementPanel robot={robot} />
        </div>
        <div className="space-y-4 xl:col-span-6">
          <RobotScene3D
            config={config}
            snapshot={snapshot}
            emergencyStopped={estop.active}
            heightClass="h-[380px]"
            compact
          />
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-3 font-mono">
              <div className="text-[10px] text-slate-400">BODY HEIGHT Δ</div>
              <div className="mt-1 text-lg font-bold text-cyan-300 tabular-nums">
                {snapshot.bodyOffsets.heightDeltaMm >= 0 ? '+' : ''}
                {snapshot.bodyOffsets.heightDeltaMm.toFixed(0)} mm
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-3 font-mono">
              <div className="text-[10px] text-slate-400">FORE-AFT SHIFT</div>
              <div className="mt-1 text-lg font-bold text-white tabular-nums">
                {snapshot.bodyOffsets.shiftXMm >= 0 ? '+' : ''}
                {snapshot.bodyOffsets.shiftXMm.toFixed(0)} mm
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-chassis-850/90 p-3 font-mono">
              <div className="text-[10px] text-slate-400">BODY PITCH</div>
              <div className="mt-1 text-lg font-bold text-amber-300 tabular-nums">
                {snapshot.bodyOffsets.pitchDeg >= 0 ? '+' : ''}
                {snapshot.bodyOffsets.pitchDeg.toFixed(1)}°
              </div>
            </div>
          </div>
        </div>
      </div>

      <ServoMonitorPanel robot={robot} />
    </div>
  );
}
