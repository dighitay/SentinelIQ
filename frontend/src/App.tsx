import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Sidebar, PageId } from './components/Sidebar';

// Pages
import { Overview } from './pages/Overview';
import { SecurityEvents } from './pages/SecurityEvents';
import { AnomalyDetection } from './pages/AnomalyDetection';
import { AlertCorrelation } from './pages/AlertCorrelation';
import { Incidents } from './pages/Incidents';
import { AttackGraph } from './pages/AttackGraph';
import { ThreatIntelligence } from './pages/ThreatIntelligence';
import { Vulnerabilities } from './pages/Vulnerabilities';
import { AssetInventory } from './pages/AssetInventory';
import { DataQuality } from './pages/DataQuality';
import { AnalyticsReports } from './pages/AnalyticsReports';
import { SqlWorkspace } from './pages/SqlWorkspace';
import { PowerBiWorkspace } from './pages/PowerBiWorkspace';
import { DetectionRules } from './pages/DetectionRules';
import { AuditLogs } from './pages/AuditLogs';

export const MainLayout: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageId>('overview');
  const [refreshKey, setRefreshKey] = useState(0);
  const [simToast, setSimToast] = useState<string | null>(null);

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
  };

  const handleSimulationSuccess = (res: any) => {
    setSimToast(`Synthetic Attack Scenario Injected: ${res.events_injected} multi-stage events, incident ${res.created_incident_id} created.`);
    setTimeout(() => setSimToast(null), 6000);
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'overview':
        return <Overview key={refreshKey} onNavigate={setCurrentPage} />;
      case 'events':
        return <SecurityEvents key={refreshKey} />;
      case 'anomalies':
        return <AnomalyDetection key={refreshKey} />;
      case 'correlations':
        return <AlertCorrelation key={refreshKey} />;
      case 'incidents':
        return <Incidents key={refreshKey} />;
      case 'graph':
        return <AttackGraph key={refreshKey} />;
      case 'threat':
        return <ThreatIntelligence key={refreshKey} />;
      case 'vulnerabilities':
        return <Vulnerabilities key={refreshKey} />;
      case 'assets':
        return <AssetInventory key={refreshKey} />;
      case 'quality':
        return <DataQuality key={refreshKey} />;
      case 'eda':
        return <AnalyticsReports key={refreshKey} />;
      case 'sql':
        return <SqlWorkspace key={refreshKey} />;
      case 'powerbi':
        return <PowerBiWorkspace key={refreshKey} />;
      case 'rules':
        return <DetectionRules key={refreshKey} />;
      case 'audit':
        return <AuditLogs key={refreshKey} />;
      default:
        return <Overview key={refreshKey} onNavigate={setCurrentPage} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors">
      <Navbar onRefresh={handleRefresh} onSimulationSuccess={handleSimulationSuccess} />

      {/* Floating Simulation Alert Toast */}
      {simToast && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-xl bg-red-950 border border-red-600 shadow-[0_0_20px_rgba(239,68,68,0.4)] text-xs font-mono text-red-200 flex items-center justify-between gap-4 max-w-md animate-bounce">
          <span>{simToast}</span>
          <button
            onClick={() => setSimToast(null)}
            className="text-red-400 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <Sidebar currentPage={currentPage} onSelectPage={setCurrentPage} />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          {renderCurrentPage()}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <MainLayout />
    </ThemeProvider>
  );
};

export default App;
