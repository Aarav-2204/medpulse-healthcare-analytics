import React, { useEffect, useState } from 'react';
import { api } from './api/client';
import ChangePasswordModal from './components/ChangePasswordModal';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import AiInsightsPage from './pages/AiInsightsPage';
import DepartmentsPage from './pages/DepartmentsPage';
import DoctorsPage from './pages/DoctorsPage';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import PatientsPage from './pages/PatientsPage';

const DEFAULT_FILTERS = {
  start_date: '',
  end_date: '',
  department: 'All',
  gender: 'All',
  status: 'All',
};

function DashboardShell() {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [dbStatus, setDbStatus] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  useEffect(() => {
    api
      .health()
      .then((res) => setDbStatus(res))
      .catch(() => {});
  }, [user]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Initializing MedPulse Analytics...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const handleExport = async (type) => {
    setExporting(true);
    try {
      if (activeTab === 'patients') {
        if (type === 'csv') await api.exportPatientsCsv(filters);
        else await api.exportPatientsExcel(filters);
      } else {
        if (type === 'csv') await api.exportAnalyticsCsv(filters);
        else await api.exportAnalyticsExcel(filters);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        user={user}
        onLogout={logout}
        onOpenChangePassword={() => setPasswordModalOpen(true)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Header
          activeTab={activeTab}
          onOpenMobile={() => setMobileOpen(true)}
          dbStatus={dbStatus}
          onExportCsv={() => handleExport('csv')}
          onExportExcel={() => handleExport('xlsx')}
          exporting={exporting}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewPage
              filters={filters}
              onChangeFilters={setFilters}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            />
          )}
          {activeTab === 'patients' && (
            <PatientsPage
              filters={filters}
              onChangeFilters={setFilters}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            />
          )}
          {activeTab === 'doctors' && <DoctorsPage />}
          {activeTab === 'departments' && <DepartmentsPage filters={filters} />}
          {activeTab === 'insights' && <AiInsightsPage />}
        </main>
      </div>

      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        username={user?.username}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DashboardShell />
    </AuthProvider>
  );
}
