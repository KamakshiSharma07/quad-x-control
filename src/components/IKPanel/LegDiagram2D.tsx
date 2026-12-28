import { IKResult, LegGeometry, Vec2 } from '../../types/robotics';
import { compute2DOFFKRad } from '../../robotics/kinematics/forwardKinematics';

interface LegDiagram2DProps {
  leg: LegGeometry;
  target: Vec2;
  ikResult: IKResult;
  onPickTarget?: (pt: Vec2) => void;
}

/**
 * Interactive 2D Sagittal-Plane schematic showing hip pivot, L1 upper link,
 * knee pivot, L2 lower link, foot position, and the exact reachable annulus.
 */
export function LegDiagram2D({ leg, target, ikResult, onPickTarget }: LegDiagram2DProps) {
  const size = 340;
  const cx = size / 2;
  const cy = 62; // Place hip near top center since feet hang below (negative z)
  const maxReach = leg.L1 + leg.L2;
  const minReach = Math.abs(leg.L1 - leg.L2);
  const scale = 1.15 * (190 / Math.max(120, maxReach)); // px per mm

  const toSvg = (x: number, z: number) => ({
    sx: cx + x * scale,
    sy: cy - z * scale, // invert z so +z is up
  });

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPickTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * size;
    const py = ((e.clientY - rect.top) / rect.height) * size;
    const xMm = Math.round((px - cx) / scale);
    const zMm = Math.round((cy - py) / scale);
    onPickTarget({ x: xMm, z: zMm });
  };

  const hipPt = toSvg(0, 0);
  const targetPt = toSvg(target.x, target.z);

  let kneePt = hipPt;
  let footPt = hipPt;
  let hasSolution = false;

  if (ikResult.angles) {
    const fk = compute2DOFFKRad(leg, ikResult.angles.q1Rad, ikResult.angles.q2Rad);
    kneePt = toSvg(fk.knee.x, fk.knee.z);
    footPt = toSvg(fk.foot.x, fk.foot.z);
    hasSolution = true;
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      onClick={handleClick}
      className="w-full cursor-crosshair rounded-xl border border-slate-800 bg-[#070c15] panel-grid"
    >
      {/* Coordinate Axes */}
      <line x1={0} y1={hipPt.sy} x2={size} y2={hipPt.sy} stroke="#1e293b" strokeWidth={1} strokeDasharray="4 4" />
      <line x1={hipPt.sx} y1={0} x2={hipPt.sx} y2={size} stroke="#1e293b" strokeWidth={1} strokeDasharray="4 4" />

      {/* Outer Max Reach Circle */}
      <circle
        cx={hipPt.sx}
        cy={hipPt.sy}
        r={maxReach * scale}
        fill="rgba(6, 182, 212, 0.05)"
        stroke="#0891b2"
        strokeWidth={1.2}
        strokeDasharray="5 4"
      />

      {/* Inner Dead-Zone Circle */}
      {minReach > 1 && (
        <circle
          cx={hipPt.sx}
          cy={hipPt.sy}
          r={minReach * scale}
          fill="rgba(239, 68, 68, 0.08)"
          stroke="#ef4444"
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      )}

      {/* Axis labels */}
      <text x={size - 48} y={hipPt.sy - 6} fill="#64748b" fontSize={10} fontFamily="monospace">
        +x FWD
      </text>
      <text x={hipPt.sx + 6} y={size - 10} fill="#64748b" fontSize={10} fontFamily="monospace">
        -z DOWN
      </text>
      <text x={10} y={20} fill="#94a3b8" fontSize={10} fontFamily="monospace">
        {leg.id} · Click canvas to set target
      </text>

      {/* Valid 2-Link Mechanism */}
      {hasSolution && (
        <>
          {/* L1 Upper Link */}
          <line
            x1={hipPt.sx}
            y1={hipPt.sy}
            x2={kneePt.sx}
            y2={kneePt.sy}
            stroke={ikResult.valid ? '#22d3ee' : '#f59e0b'}
            strokeWidth={10}
            strokeLinecap="round"
          />
          <line
            x1={hipPt.sx}
            y1={hipPt.sy}
            x2={kneePt.sx}
            y2={kneePt.sy}
            stroke="#0b1220"
            strokeWidth={3}
            strokeLinecap="round"
          />

          {/* L2 Lower Link */}
          <line
            x1={kneePt.sx}
            y1={kneePt.sy}
            x2={footPt.sx}
            y2={footPt.sy}
            stroke={ikResult.valid ? '#f59e0b' : '#ef4444'}
            strokeWidth={8}
            strokeLinecap="round"
          />

          {/* Knee Pivot */}
          <circle cx={kneePt.sx} cy={kneePt.sy} r={7} fill="#0f172a" stroke="#f59e0b" strokeWidth={2.5} />
          <text
            x={kneePt.sx + (kneePt.sx < hipPt.sx ? -54 : 12)}
            y={kneePt.sy + 4}
            fill="#fbbf24"
            fontSize={10}
            fontFamily="monospace"
          >
            q2={ikResult.angles!.q2Deg.toFixed(1)}°
          </text>

          {/* Computed Foot */}
          <circle cx={footPt.sx} cy={footPt.sy} r={6} fill="#10b981" stroke="#070a0f" strokeWidth={2} />
        </>
      )}

      {/* Target Crosshair */}
      <g>
        <circle
          cx={targetPt.sx}
          cy={targetPt.sy}
          r={10}
          fill="none"
          stroke={ikResult.valid ? '#10b981' : '#ef4444'}
          strokeWidth={1.5}
          strokeDasharray="3 2"
        />
        <line x1={targetPt.sx - 14} y1={targetPt.sy} x2={targetPt.sx + 14} y2={targetPt.sy} stroke={ikResult.valid ? '#10b981' : '#ef4444'} strokeWidth={1} />
        <line x1={targetPt.sx} y1={targetPt.sy - 14} x2={targetPt.sx} y2={targetPt.sy + 14} stroke={ikResult.valid ? '#10b981' : '#ef4444'} strokeWidth={1} />
      </g>

      {/* Hip Pivot */}
      <circle cx={hipPt.sx} cy={hipPt.sy} r={8.5} fill="#0f172a" stroke="#22d3ee" strokeWidth={2.5} />
      <text x={hipPt.sx + 12} y={hipPt.sy - 10} fill="#67e8f9" fontSize={10} fontFamily="monospace">
        HIP (0,0)
      </text>
    </svg>
  );
}
