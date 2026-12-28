import {
  Activity,
  Box,
  Compass,
  Footprints,
  Gamepad2,
  LayoutDashboard,
  Settings,
  Sliders,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';

export type DashboardTabId =
  | 'overview'
  | 'movement'
  | 'simulation'
  | 'ik'
  | 'servos'
  | 'gait'
  | 'calibration'
  | 'sensors'
  | 'connection'
  | 'settings';

export interface NavItem {
  id: DashboardTabId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  group: 'CONTROL' | 'KINEMATICS' | 'HARDWARE';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard, group: 'CONTROL' },
  { id: 'movement', label: 'Movement Control', shortLabel: 'Movement', icon: Gamepad2, group: 'CONTROL' },
  { id: 'simulation', label: '3D Robot Simulation', shortLabel: '3D Sim', icon: Box, group: 'CONTROL' },
  { id: 'ik', label: 'Inverse Kinematics', shortLabel: '2-DOF IK', icon: Compass, group: 'KINEMATICS' },
  { id: 'servos', label: 'Knee & Hip Control', shortLabel: '8 Servos', icon: Sliders, group: 'KINEMATICS' },
  { id: 'gait', label: 'Walking & Gait Settings', shortLabel: 'Gaits', icon: Footprints, group: 'KINEMATICS' },
  { id: 'calibration', label: 'Servo Calibration', shortLabel: 'Calibration', icon: Wrench, group: 'HARDWARE' },
  { id: 'sensors', label: 'Sensors', shortLabel: 'Sensors', icon: Activity, group: 'HARDWARE' },
  { id: 'connection', label: 'ESP32 Connection', shortLabel: 'ESP32', icon: Wifi, group: 'HARDWARE' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, group: 'HARDWARE' },
];

interface SidebarProps {
  activeTab: DashboardTabId;
  onSelectTab: (tab: DashboardTabId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: NavItem['group'][] = ['CONTROL', 'KINEMATICS', 'HARDWARE'];

  const renderContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-3 lg:hidden">
        <span className="font-mono text-xs font-bold tracking-wider text-cyan-300">
          QUAD-X NAVIGATION
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((grp) => (
          <div key={grp}>
            <div className="mb-1.5 px-2.5 font-mono text-[10px] font-semibold tracking-widest text-slate-500">
              {grp}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((n) => n.group === grp).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-200 ring-1 ring-inset ring-cyan-500/35'
                        : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-cyan-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-3">
        <div className="rounded-lg border border-slate-800 bg-chassis-950/80 p-2.5 font-mono text-[10px] leading-relaxed text-slate-400">
          <div className="flex items-center justify-between text-slate-300">
            <span>Architecture</span>
            <span className="text-cyan-400">8-DOF</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Joints / Leg</span>
            <span>2 (Hip + Knee)</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Hip Roll / 3rd</span>
            <span className="text-amber-400">NONE</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-56 shrink-0 border-r border-slate-800/80 bg-[#090d16] lg:block">
        {renderContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-64 border-r border-slate-800 bg-[#090d16] shadow-2xl">
            {renderContent()}
          </aside>
        </div>
      )}
    </>
  );
}
