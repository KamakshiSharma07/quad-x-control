import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import {
  LEG_IDS,
  LegId,
  RobotConfig,
  RobotStateSnapshot,
} from '../../types/robotics';
import { degToRad } from '../../utils/math';
import { compute2DOFFKDeg } from '../../robotics/kinematics/forwardKinematics';

const MM_TO_SCENE = 0.01; // 100 mm = 1.0 scene unit

interface RobotModelProps {
  config: RobotConfig;
  snapshot: RobotStateSnapshot;
  showLabels?: boolean;
  highlightedLeg?: LegId | null;
  onSelectLeg?: (legId: LegId) => void;
  emergencyStopped?: boolean;
}

/**
 * Pure 8-DOF 3D quadruped robot model driven directly by calculated
 * joint angles (q1 = HIP, q2 = KNEE) from the 2-DOF kinematics engine.
 *
 * Strictly NO 3rd lateral hip roll/abduction joint exists in this rig.
 *
 * World frame:
 *   +X = Forward (nose)
 *   +Y = Up
 *   +Z = Right side of chassis
 */
export function RobotModel({
  config,
  snapshot,
  showLabels = false,
  highlightedLeg = null,
  onSelectLeg,
  emergencyStopped = false,
}: RobotModelProps) {
  const { body, legs } = config;
  const bodyL = body.length * MM_TO_SCENE;
  const bodyW = body.width * MM_TO_SCENE;
  const bodyH = body.height * MM_TO_SCENE;

  // Compute exact world elevation and pitch from FK foot coordinates
  // so planted feet sit cleanly on the y = 0 floor plane.
  const { chassisY, chassisPitchRad, footGroundStates } = useMemo(() => {
    const legWorldY: Record<LegId, number> = { FL: 0, FR: 0, RL: 0, RR: 0 };
    let lowestY = Infinity;

    const fkMap = {} as Record<LegId, { footX: number; footZ: number }>;
    for (const legId of LEG_IDS) {
      const m = snapshot.currentMathAngles[legId];
      const fk = compute2DOFFKDeg(legs[legId], m.q1Deg, m.q2Deg);
      fkMap[legId] = { footX: fk.foot.x, footZ: fk.foot.z };
    }

    const frontZ = (fkMap.FL.footZ + fkMap.FR.footZ) / 2;
    const rearZ = (fkMap.RL.footZ + fkMap.RR.footZ) / 2;
    const wheelbase = Math.max(40, legs.FL.hipMount.x - legs.RL.hipMount.x);
    // Rotate around +Z by positive pitch lifts +X (front) nose up
    const pitchRad = Math.atan2(rearZ - frontZ, wheelbase);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);

    for (const legId of LEG_IDS) {
      const hip = legs[legId].hipMount;
      const localX = hip.x + fkMap[legId].footX;
      const localY = hip.y + fkMap[legId].footZ;
      // Rotate local (x, y) around +Z by pitchRad to find foot height in world frame
      const rotatedY = localX * sinP + localY * cosP;
      legWorldY[legId] = rotatedY;
      if (rotatedY < lowestY) lowestY = rotatedY;
    }

    const footRadiusMm = 8.5;
    const elevMm = Number.isFinite(lowestY) ? -lowestY + footRadiusMm : body.defaultStandHeight;

    const states: Record<LegId, { isSwing: boolean; clearanceMm: number }> = {
      FL: { isSwing: false, clearanceMm: 0 },
      FR: { isSwing: false, clearanceMm: 0 },
      RL: { isSwing: false, clearanceMm: 0 },
      RR: { isSwing: false, clearanceMm: 0 },
    };
    for (const legId of LEG_IDS) {
      const clearance = legWorldY[legId] - lowestY;
      states[legId] = {
        isSwing: snapshot.isWalking
          ? snapshot.legPhases[legId].isSwing
          : clearance > 4,
        clearanceMm: clearance,
      };
    }

    return {
      chassisY: elevMm * MM_TO_SCENE,
      chassisPitchRad: pitchRad,
      footGroundStates: states,
    };
  }, [legs, body.defaultStandHeight, snapshot.currentMathAngles, snapshot.isWalking, snapshot.legPhases]);

  const statusLedColor = emergencyStopped
    ? '#ef4444'
    : snapshot.isWalking
      ? '#10b981'
      : '#22d3ee';

  return (
    <group position={[0, chassisY, 0]} rotation={[0, 0, chassisPitchRad]}>
      {/* Main Chassis Shell */}
      <group>
        {/* Core lower chassis plate */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[bodyL * 0.94, bodyH * 0.72, bodyW * 0.96]} />
          <meshStandardMaterial color="#182234" metalness={0.62} roughness={0.34} />
        </mesh>

        {/* Top armored cover */}
        <mesh position={[0, bodyH * 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[bodyL * 0.86, bodyH * 0.24, bodyW * 0.84]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.42} />
        </mesh>

        {/* Top electronics spine strip (ESP32 deck) */}
        <mesh position={[-bodyL * 0.04, bodyH * 0.5, 0]} castShadow>
          <boxGeometry args={[bodyL * 0.54, bodyH * 0.08, bodyW * 0.42]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.28} />
        </mesh>

        {/* Lateral structural side rails */}
        {[-1, 1].map((side) => (
          <mesh
            key={`rail-${side}`}
            position={[0, 0, side * bodyW * 0.49]}
            castShadow
          >
            <boxGeometry args={[bodyL * 0.88, bodyH * 0.36, 0.06]} />
            <meshStandardMaterial color="#273449" metalness={0.78} roughness={0.28} />
          </mesh>
        ))}

        {/* Forward direction head / sensor pod (+X nose) */}
        <group position={[bodyL * 0.51, bodyH * 0.05, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, bodyH * 0.68, bodyW * 0.7]} />
            <meshStandardMaterial color="#101828" metalness={0.68} roughness={0.32} />
          </mesh>
          {/* Glowing sensor visor strip */}
          <mesh position={[0.125, 0.03, 0]}>
            <boxGeometry args={[0.025, 0.07, bodyW * 0.5]} />
            <meshStandardMaterial
              color={statusLedColor}
              emissive={statusLedColor}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
          {/* Twin rangefinder / camera barrels */}
          {[-bodyW * 0.17, bodyW * 0.17].map((zOff, idx) => (
            <mesh
              key={`eye-${idx}`}
              position={[0.128, -0.06, zOff]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.055, 0.062, 0.04, 16]} />
              <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}
        </group>

        {/* Rear status LED bar (-X tail) */}
        <mesh position={[-bodyL * 0.485, bodyH * 0.05, 0]}>
          <boxGeometry args={[0.03, 0.05, bodyW * 0.44]} />
          <meshStandardMaterial
            color={emergencyStopped ? '#ef4444' : '#f59e0b'}
            emissive={emergencyStopped ? '#ef4444' : '#f59e0b'}
            emissiveIntensity={emergencyStopped ? 2.5 : 1.0}
            toneMapped={false}
          />
        </mesh>

        {/* Top forward indicator chevron arrow */}
        <mesh position={[bodyL * 0.28, bodyH * 0.51, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.07, 0.16, 3]} />
          <meshStandardMaterial
            color={statusLedColor}
            emissive={statusLedColor}
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>

      {/* Four Independent 2-DOF Legs (HIP + KNEE ONLY) */}
      {LEG_IDS.map((legId) => {
        const leg = legs[legId];
        const math = snapshot.currentMathAngles[legId];
        const hipPos: [number, number, number] = [
          leg.hipMount.x * MM_TO_SCENE,
          leg.hipMount.y * MM_TO_SCENE,
          leg.hipMount.z * MM_TO_SCENE,
        ];
        const L1 = leg.L1 * MM_TO_SCENE;
        const L2 = leg.L2 * MM_TO_SCENE;
        const isHighlighted = highlightedLeg === legId;
        const isSwing = footGroundStates[legId].isSwing;
        const sideSign = leg.side === 'LEFT' ? -1 : 1;

        const accentColor = isHighlighted
          ? '#fbbf24'
          : emergencyStopped
            ? '#ef4444'
            : isSwing
              ? '#38bdf8'
              : '#06b6d4';

        return (
          <group
            key={legId}
            position={hipPos}
            onClick={(e) => {
              e.stopPropagation();
              onSelectLeg?.(legId);
            }}
          >
            {/* Fixed hip servo housing attached solidly to chassis (NO roll DOF!) */}
            <mesh position={[0, 0, -sideSign * 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.145, 0.145, 0.19, 20]} />
              <meshStandardMaterial
                color={isHighlighted ? '#3b2f15' : '#1e293b'}
                metalness={0.75}
                roughness={0.3}
              />
            </mesh>

            {/* Hip servo rectangular mounting bracket */}
            <mesh position={[0, 0, -sideSign * 0.11]} castShadow>
              <boxGeometry args={[0.26, 0.24, 0.12]} />
              <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.4} />
            </mesh>

            {/* Hip accent ring */}
            <mesh position={[0, 0, sideSign * 0.04]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.115, 0.015, 10, 24]} />
              <meshStandardMaterial
                color={accentColor}
                emissive={accentColor}
                emissiveIntensity={isHighlighted ? 2.2 : 1.1}
              />
            </mesh>

            {/* HIP JOINT ROTATION (q1 around +Z axis — sagittal pitch only) */}
            <group rotation={[0, 0, degToRad(math.q1Deg)]}>
              {/* Upper leg link (L1) */}
              <mesh position={[L1 / 2, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[L1, 0.16, 0.085]} />
                <meshStandardMaterial
                  color={isHighlighted ? '#f59e0b' : '#334155'}
                  metalness={0.68}
                  roughness={0.28}
                />
              </mesh>
              {/* Side accent channel on upper leg */}
              <mesh position={[L1 / 2, 0, sideSign * 0.045]}>
                <boxGeometry args={[L1 * 0.72, 0.036, 0.012]} />
                <meshStandardMaterial
                  color={accentColor}
                  emissive={accentColor}
                  emissiveIntensity={isHighlighted ? 1.8 : 0.85}
                />
              </mesh>

              {/* Floating joint angle label at hip */}
              {showLabels && (
                <Html position={[0.05, 0.22, sideSign * 0.12]} center distanceFactor={6}>
                  <div className="pointer-events-none select-none whitespace-nowrap rounded border border-cyan-500/40 bg-[#070a0f]/90 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200 shadow-lg">
                    <span className="font-bold text-white">{legId}_H</span>{' '}
                    {math.q1Deg.toFixed(1)}°
                  </div>
                </Html>
              )}

              {/* Knee pivot located at exact end of L1 */}
              <group position={[L1, 0, 0]}>
                {/* Knee servo drum */}
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.115, 0.115, 0.145, 20]} />
                  <meshStandardMaterial
                    color={isHighlighted ? '#451a03' : '#1e293b'}
                    metalness={0.8}
                    roughness={0.25}
                  />
                </mesh>
                <mesh position={[0, 0, sideSign * 0.075]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.088, 0.014, 10, 22]} />
                  <meshStandardMaterial
                    color={accentColor}
                    emissive={accentColor}
                    emissiveIntensity={isHighlighted ? 2.2 : 1.0}
                  />
                </mesh>

                {/* KNEE JOINT ROTATION (q2 around +Z axis) */}
                <group rotation={[0, 0, degToRad(math.q2Deg)]}>
                  {/* Lower leg link (L2) tapered */}
                  <mesh position={[L2 / 2, 0, 0]} castShadow receiveShadow>
                    <boxGeometry args={[L2, 0.105, 0.068]} />
                    <meshStandardMaterial
                      color={isHighlighted ? '#fbbf24' : '#475569'}
                      metalness={0.72}
                      roughness={0.26}
                    />
                  </mesh>

                  {/* Lower leg reinforcing strip */}
                  <mesh position={[L2 * 0.45, 0, sideSign * 0.038]}>
                    <boxGeometry args={[L2 * 0.68, 0.025, 0.01]} />
                    <meshStandardMaterial
                      color={accentColor}
                      emissive={accentColor}
                      emissiveIntensity={isHighlighted ? 1.8 : 0.7}
                    />
                  </mesh>

                  {showLabels && (
                    <Html position={[0.0, 0.19, sideSign * 0.14]} center distanceFactor={6}>
                      <div className="pointer-events-none select-none whitespace-nowrap rounded border border-amber-500/40 bg-[#070a0f]/90 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 shadow-lg">
                        <span className="font-bold text-white">{legId}_K</span>{' '}
                        {math.q2Deg.toFixed(1)}°
                      </div>
                    </Html>
                  )}

                  {/* Rubber Foot Tip at exact end of L2 */}
                  <mesh position={[L2, 0, 0]} castShadow receiveShadow>
                    <sphereGeometry args={[0.085, 16, 16]} />
                    <meshStandardMaterial
                      color={isSwing ? '#0284c7' : '#0f172a'}
                      roughness={0.85}
                      metalness={0.1}
                    />
                  </mesh>
                  <mesh position={[L2, 0, 0]}>
                    <sphereGeometry args={[0.055, 12, 12]} />
                    <meshStandardMaterial
                      color={isSwing ? '#38bdf8' : '#10b981'}
                      emissive={isSwing ? '#38bdf8' : '#10b981'}
                      emissiveIntensity={isSwing ? 1.6 : 0.9}
                    />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
