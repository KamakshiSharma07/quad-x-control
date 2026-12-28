import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRobotController } from './hooks/useRobotController';
import { HeaderBar } from './components/Dashboard/HeaderBar';
import { DashboardTabId, Sidebar } from './components/Dashboard/Sidebar';
import { OverviewTab } from './components/Dashboard/OverviewTab';
import { MovementTab } from './components/MovementControls/MovementTab';
import { RobotSimTab } from './components/Robot3D/RobotSimTab';
import { IKWorkbench } from './components/IKPanel/IKWorkbench';
import { ServoControlTab } from './components/ServoControls/ServoControlTab';
import { GaitControlTab } from './components/GaitPanel/GaitControlTab';
import { ServoCalibrationTab } from './components/ServoControls/ServoCalibrationTab';
import { SensorsTab } from './components/SensorPanel/SensorsTab';
import { ConnectionTab } from './components/ConnectionPanel/ConnectionTab';
import { SettingsTab } from './components/Dashboard/SettingsTab';

export function App() {
  const robot = useRobotController();
  const [activeTab, setActiveTab] = useState<DashboardTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderTab = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab robot={robot} onNavigate={setActiveTab} />;
      case 'movement':
        return <MovementTab robot={robot} />;
      case 'simulation':
        return <RobotSimTab robot={robot} />;
      case 'ik':
        return <IKWorkbench robot={robot} />;
      case 'servos':
        return <ServoControlTab robot={robot} />;
      case 'gait':
        return <GaitControlTab robot={robot} />;
      case 'calibration':
        return <ServoCalibrationTab robot={robot} />;
      case 'sensors':
        return <SensorsTab robot={robot} />;
      case 'connection':
        return <ConnectionTab robot={robot} />;
      case 'settings':
        return <SettingsTab robot={robot} />;
      default:
        return <OverviewTab robot={robot} onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#070a0f] text-slate-100">
      <HeaderBar
        robot={robot}
        onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main className="flex-1 overflow-y-auto px-4 py-4 lg:px-6 lg:py-5">
          <div className="mx-auto max-w-[1520px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {renderTab()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
