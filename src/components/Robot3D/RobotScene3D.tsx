import { useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Eye, Layers, RotateCcw, Tag } from 'lucide-react';
import { LEG_IDS, LegId, RobotConfig, RobotStateSnapshot } from '../../types/robotics';
import { RobotModel } from './RobotModel';

export type CameraPreset = 'ISO' | 'FRONT' | 'REAR' | 'SIDE' | 'TOP';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  ISO: { pos: [3.2, 2.1, 3.0], target: [0, 0.95, 0], label: 'ISO' },
  FRONT: { pos: [4.2, 1.3, 0.0], target: [0, 0.95, 0], label: 'Front' },
  REAR: { pos: [-4.2, 1.3, 0.0], target: [0, 0.95, 0], label: 'Rear' },
  SIDE: { pos: [0.0, 1.25, 4.4], target: [0, 0.95, 0], label: 'Side' },
  TOP: { pos: [0.0, 5.1, 0.01], target: [0, 0.95, 0], label: 'Top' },
};

function CameraRig({
  preset,
  presetVersion,
}: {
  preset: CameraPreset;
  presetVersion: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    const cfg = CAMERA_PRESETS[preset];
    camera.position.set(...cfg.pos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    } else {
      camera.lookAt(...cfg.target);
    }
  }, [preset, presetVersion, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.6}
      maxDistance={9.5}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  );
}

interface RobotScene3DProps {
  config: RobotConfig;
  snapshot: RobotStateSnapshot;
  emergencyStopped?: boolean;
  heightClass?: string;
  compact?: boolean;
  highlightedLeg?: LegId | null;
  onHighlightLeg?: (leg: LegId | null) => void;
}

export function RobotScene3D({
  config,
  snapshot,
  emergencyStopped = false,
  heightClass = 'h-[430px]',
  compact = false,
  highlightedLeg: externalHighlight,
  onHighlightLeg,
}: RobotScene3DProps) {
  const [preset, setPreset] = useState<CameraPreset>('ISO');
  const [presetVersion, setPresetVersion] = useState(0);
  const [showLabels, setShowLabels] = useState(!compact);
  const [localHighlight, setLocalHighlight] = useState<LegId | null>(null);

  const highlightedLeg = externalHighlight !== undefined ? externalHighlight : localHighlight;
  const setHighlightedLeg = (leg: LegId | null) => {
    setLocalHighlight(leg);
    onHighlightLeg?.(leg);
  };

  const applyPreset = (p: CameraPreset) => {
    setPreset(p);
    setPresetVersion((v) => v + 1);
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0b1220] via-[#090e18] to-[#06090f] shadow-panel ${heightClass}`}
    >
      {/* 3D Canvas */}
      <Canvas shadows camera={{ position: [3.2, 2.1, 3.0], fov: 38 }} dpr={[1, 2]}>
        <color attach="background" args={['#080d16']} />
        <fog attach="fog" args={['#080d16', 6.5, 16]} />

        {/* Studio robotics lighting */}
        <ambientLight intensity={0.48} color="#cbd5e1" />
        <hemisphereLight args={['#38bdf8', '#0f172a', 0.45]} />
        <directionalLight
          position={[4.5, 7, 3.5]}
          intensity={1.35}
          color="#f8fafc"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={18}
          shadow-camera-left={-3.5}
          shadow-camera-right={3.5}
          shadow-camera-top={3.5}
          shadow-camera-bottom={-3.5}
        />
        <pointLight position={[-3.5, 2.5, -2.5]} intensity={0.9} color="#06b6d4" />
        <pointLight position={[2.8, 1.5, -2.8]} intensity={0.45} color="#6366f1" />

        {/* Ground Grid */}
        <Grid
          args={[14, 14]}
          position={[0, 0.002, 0]}
          cellSize={0.5}
          cellThickness={0.55}
          cellColor="#1e293b"
          sectionSize={2.0}
          sectionThickness={1.0}
          sectionColor="#0e7490"
          fadeDistance={11}
          fadeStrength={1.6}
          infiniteGrid
        />
        <ContactShadows
          position={[0, 0.005, 0]}
          opacity={0.55}
          scale={6}
          blur={2.1}
          far={3.5}
          color="#020617"
        />

        {/* Forward +X ground axis arrow marker */}
        <group position={[0, 0.01, 0]}>
          <mesh position={[1.4, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.9, 8]} />
            <meshBasicMaterial color="#06b6d4" transparent opacity={0.45} />
          </mesh>
          <mesh position={[1.88, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.045, 0.14, 8]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.65} />
          </mesh>
        </group>

        <RobotModel
          config={config}
          snapshot={snapshot}
          showLabels={showLabels}
          highlightedLeg={highlightedLeg}
          onSelectLeg={(leg) => setHighlightedLeg(highlightedLeg === leg ? null : leg)}
          emergencyStopped={emergencyStopped}
        />

        <CameraRig preset={preset} presetVersion={presetVersion} />
      </Canvas>

      {/* Top-Left HUD Badge */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-[#070a0f]/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md">
          <span
            className={`h-2 w-2 rounded-full ${
              emergencyStopped
                ? 'animate-pulse bg-red-500'
                : snapshot.isWalking
                  ? 'animate-pulse bg-emerald-400'
                  : 'bg-cyan-400'
            }`}
          />
          <span className="font-mono tracking-wide">
            {emergencyStopped
              ? 'E-STOP ACTIVE'
              : snapshot.isWalking
                ? `${snapshot.activeGait} · ${snapshot.movementCommand}`
                : snapshot.activeAction}
          </span>
        </div>
        <div className="rounded-lg border border-slate-700/70 bg-[#070a0f]/80 px-2 py-1 font-mono text-[10px] text-slate-400 backdrop-blur-md">
          8-DOF · 2/LEG · PITCH {snapshot.estimatedBodyPitchDeg.toFixed(1)}°
        </div>
      </div>

      {/* Top-Right Camera Preset Buttons */}
      <div className="absolute right-3 top-3 flex flex-wrap items-center gap-1 rounded-lg border border-slate-700/70 bg-[#070a0f]/85 p-1 backdrop-blur-md">
        <Eye className="mx-1 h-3.5 w-3.5 text-slate-400" />
        {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => applyPreset(p)}
            className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition ${
              preset === p
                ? 'bg-cyan-500/25 text-cyan-300 ring-1 ring-cyan-500/50'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {CAMERA_PRESETS[p].label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => applyPreset('ISO')}
          title="Reset Camera"
          className="ml-0.5 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* Bottom Controls Overlay: Labels + Leg Highlight */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-slate-700/70 bg-[#070a0f]/85 p-1 backdrop-blur-md">
          <Layers className="mx-1 h-3.5 w-3.5 text-slate-400" />
          <button
            type="button"
            onClick={() => setHighlightedLeg(null)}
            className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
              highlightedLeg === null
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ALL
          </button>
          {LEG_IDS.map((leg) => (
            <button
              key={leg}
              type="button"
              onClick={() => setHighlightedLeg(highlightedLeg === leg ? null : leg)}
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                highlightedLeg === leg
                  ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-500/50'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {leg}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <div className="hidden items-center gap-2 rounded-lg border border-slate-700/70 bg-[#070a0f]/80 px-2.5 py-1 font-mono text-[10px] text-slate-400 backdrop-blur-md sm:flex">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Stance
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Swing
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-medium backdrop-blur-md transition ${
              showLabels
                ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700/70 bg-[#070a0f]/85 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Tag className="h-3 w-3" />
            Angle Labels
          </button>
        </div>
      </div>
    </div>
  );
}
