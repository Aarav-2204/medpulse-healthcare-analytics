import React from 'react';
import {
  Activity,
  Building2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'patients', label: 'Patient Management', icon: Users },
  { id: 'doctors', label: 'Doctors Directory', icon: Stethoscope },
  { id: 'departments', label: 'Department Analytics', icon: Building2 },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  user,
  onLogout,
  onOpenChangePassword,
}) {
  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900">
              MedPulse
            </div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-teal-700">
              Clinical BI Suite
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 px-3 py-5">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Analytics Modules
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-teal-50 text-teal-800 shadow-sm ring-1 ring-teal-200/80'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${
                  isActive ? 'text-teal-600' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
              {item.id === 'insights' && (
                <span className="ml-auto rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  AI
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Footer */}
      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3">
          <div className="text-xs font-semibold text-slate-800 truncate">
            {user?.full_name || 'Hospital Admin'}
          </div>
          <div className="text-[11px] text-slate-500 truncate">
            {user?.role || 'Administrator'}
          </div>
        </div>
        <div className="space-y-2">
          <button
            onClick={onOpenChangePassword}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </button>
          <button
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{navContent}</div>
        </div>
      )}
    </>
  );
}
