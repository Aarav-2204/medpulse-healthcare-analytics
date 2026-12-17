import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CLINICAL_UNITS = [
  'Cardiology',
  'Neurology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Emergency',
];

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      {/* Subtle Ambient Background Accents */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-teal-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #cbd5e1 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-200/70 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Creative Clinical Showcase Panel */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-teal-900 to-sky-900 p-8 text-white sm:p-10 relative overflow-hidden">
          {/* Decorative Mesh Glow */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-teal-400/20 blur-2xl" />
          <div className="pointer-events-none absolute -left-12 bottom-0 h-56 w-56 rounded-full bg-sky-400/15 blur-2xl" />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white/10 px-4 py-2 ring-1 ring-white/15 backdrop-blur-sm">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500 text-white">
                  <Activity className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold tracking-tight">MedPulse Analytics</span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-[11px] font-medium text-emerald-200 ring-1 ring-emerald-400/30">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Clinical Telemetry Active
              </div>
            </div>

            <h1 className="mt-8 text-3xl font-bold tracking-tight sm:text-4xl leading-tight">
              Precision Intelligence for Modern Hospitals
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200/90">
              Unify inpatient flow, department revenue velocity, length-of-stay benchmarks,
              and automated operational insights in one real-time healthcare command center.
            </p>

            {/* Creative Mini Bento Preview */}
            <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-sm">
                <div className="flex items-center justify-between text-teal-200">
                  <BarChart3 className="h-4 w-4" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    KPI Suite
                  </span>
                </div>
                <div className="mt-2 text-lg font-bold">8 Charts</div>
                <div className="text-[11px] text-slate-300">Live multi-filter BI</div>
              </div>

              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-sm">
                <div className="flex items-center justify-between text-sky-200">
                  <Building2 className="h-4 w-4" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Hospital
                  </span>
                </div>
                <div className="mt-2 text-lg font-bold">6 Units</div>
                <div className="text-[11px] text-slate-300">Bed & revenue tracking</div>
              </div>

              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-sm">
                <div className="flex items-center justify-between text-indigo-200">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Analytics
                  </span>
                </div>
                <div className="mt-2 text-lg font-bold">AI Engine</div>
                <div className="text-[11px] text-slate-300">Anomaly & trend Q&amp;A</div>
              </div>
            </div>

            {/* Decorative ECG Pulse Visualization Card */}
            <div className="mt-4 rounded-2xl bg-slate-950/40 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium text-teal-200">
                  <HeartPulse className="h-3.5 w-3.5" />
                  Connected Clinical Departments
                </span>
                <span className="text-slate-400">Real-Time Sync</span>
              </div>

              <svg
                viewBox="0 0 400 48"
                className="mt-2 h-10 w-full text-teal-400"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 26 L65 26 L78 26 L86 14 L94 38 L104 6 L114 42 L124 22 L132 26 L210 26 L222 18 L230 34 L240 8 L250 40 L260 22 L268 26 L400 26"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.85"
                />
              </svg>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {CLINICAL_UNITS.map((unit) => (
                  <span
                    key={unit}
                    className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-slate-200 ring-1 ring-white/10"
                  >
                    {unit}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-7 flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0" />
            <span>Role-based encrypted portal · FastAPI + Pandas/NumPy + MySQL</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-5 flex flex-col justify-center bg-white p-8 sm:p-10">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200/70">
              Authorized Access
            </div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Sign in with your administrator credentials to access hospital analytics,
              patient records, and executive exports.
            </p>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/10"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-10 text-sm text-slate-900 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/10"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 rounded-md p-0.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 py-3 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition hover:from-teal-700 hover:to-sky-700 disabled:opacity-60"
            >
              <span>{submitting ? 'Authenticating...' : 'Sign In to Dashboard'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>

          <div className="mt-8 border-t border-slate-100 pt-5 text-center text-[11px] text-slate-400">
            MedPulse Clinical BI Suite · Secure Hospital Operations Portal
          </div>
        </div>
      </div>
    </div>
  );
}
