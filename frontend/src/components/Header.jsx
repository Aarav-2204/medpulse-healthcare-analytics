import React, { useState } from 'react';
import { Database, Download, FileSpreadsheet, FileText, Menu } from 'lucide-react';

const TAB_META = {
  overview: {
    title: 'Hospital Performance Overview',
    subtitle: 'Real-time clinical volume, revenue velocity & patient demographics',
  },
  patients: {
    title: 'Patient Management Directory',
    subtitle: 'Search, filter, audit & manage inpatient admissions and billing',
  },
  doctors: {
    title: 'Hospital Doctors Directory',
    subtitle: 'Manage attending physicians, specializations, availability & fees',
  },
  departments: {
    title: 'Departmental Clinical & Revenue Analytics',
    subtitle: 'Performance breakdown across all 6 specialized hospital units',
  },
  insights: {
    title: 'AI-Powered Operational Insights',
    subtitle: 'Automated anomaly detection, trend slopes & executive summaries',
  },
};

export default function Header({
  activeTab,
  onOpenMobile,
  dbStatus,
  onExportCsv,
  onExportExcel,
  exporting,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const meta = TAB_META[activeTab] || TAB_META.overview;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobile}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">{meta.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {dbStatus && (
            <div
              title={dbStatus.database_note}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
                dbStatus.database_backend === 'mysql'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>
                {dbStatus.database_backend === 'mysql'
                  ? 'MySQL 8.0'
                  : dbStatus.database_backend === 'netlify'
                  ? 'Netlify Cloud'
                  : 'SQLite Demo'}
              </span>
            </div>
          )}

          <div className="relative">
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? 'Exporting...' : 'Download Report'}</span>
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onExportCsv();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-4 w-4 text-slate-500" />
                    Export as CSV (.csv)
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onExportExcel();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    Export as Excel (.xlsx)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
