import React, { useEffect, useState } from 'react';
import {
  Activity,
  BedDouble,
  CalendarCheck,
  Clock,
  DollarSign,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import FilterBar from '../components/FilterBar';
import KpiCard from '../components/KpiCard';

const PIE_COLORS = ['#0d9488', '#0284c7', '#6366f1', '#f59e0b', '#e11d48', '#64748b'];
const STATUS_COLORS = {
  Completed: '#10b981',
  Scheduled: '#0284c7',
  Cancelled: '#f59e0b',
  'No-Show': '#e11d48',
};

function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${className}`}
    >
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

const currencyFmt = (val) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function OverviewPage({ filters, onChangeFilters, onResetFilters }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getOverview(filters)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load dashboard overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters]);

  const kpis = data?.kpis;
  const charts = data?.charts;

  return (
    <div className="space-y-6">
      <FilterBar
        filters={filters}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : kpis && charts ? (
        <>
          {/* 6 KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <KpiCard
              title="Total Patients"
              value={kpis.total_patients.toLocaleString()}
              subtitle="Unique active patient cohort"
              icon={Users}
              color="teal"
            />
            <KpiCard
              title="Total Appointments"
              value={kpis.total_appointments.toLocaleString()}
              subtitle="Scheduled, completed & missed visits"
              icon={CalendarCheck}
              color="blue"
            />
            <KpiCard
              title="Total Hospital Revenue"
              value={currencyFmt(kpis.total_revenue)}
              subtitle="Inpatient & outpatient gross billing"
              icon={DollarSign}
              trend={kpis.trends?.revenue_mom}
              color="emerald"
            />
            <KpiCard
              title="Average Patient Age"
              value={`${kpis.avg_patient_age} yrs`}
              subtitle="Mean age across filtered cohort"
              icon={Activity}
              color="indigo"
            />
            <KpiCard
              title="Average Length of Stay"
              value={`${kpis.avg_length_of_stay} days`}
              subtitle={`Across ${kpis.total_admissions.toLocaleString()} admissions`}
              icon={Clock}
              color="amber"
            />
            <KpiCard
              title="Patient Admission Rate"
              value={`${kpis.admission_rate}%`}
              subtitle="Admissions per total encounters"
              icon={BedDouble}
              trend={kpis.trends?.admissions_mom}
              color="rose"
            />
          </section>

          {/* Row 1: Monthly Admissions & Revenue by Month */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <ChartCard
              title="1. Monthly Patient Admissions"
              subtitle="Inpatient admission volume across 2026"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.monthly_admissions} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="admGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="admissions"
                      name="Admissions"
                      stroke="#0d9488"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#admGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="2. Revenue by Month"
              subtitle="Gross hospital billing vs. insurance-covered share"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.monthly_revenue} margin={{ top: 8, right: 18, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val) => currencyFmt(val)}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="revenue"
                      name="Total Billing"
                      fill="#0284c7"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="insurance"
                      name="Insurance Covered"
                      fill="#14b8a6"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </section>

          {/* Row 2: Department Distribution, Age Groups, Gender */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <ChartCard
              title="3. Department-Wise Patient Distribution"
              subtitle="Inpatients & outpatients by unit"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.department_distribution}
                    layout="vertical"
                    margin={{ left: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      type="category"
                      dataKey="department"
                      width={110}
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="patients"
                      name="Unique Patients"
                      fill="#0d9488"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="4. Age-Group-Wise Patient Analysis"
              subtitle="Cohort distribution across 5 clinical age brackets"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.age_groups}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="age_group" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="patients"
                      name="Patients"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="5. Gender-Wise Patient Distribution"
              subtitle="Demographic share of active patients"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.gender_distribution}
                      dataKey="count"
                      nameKey="gender"
                      cx="50%"
                      cy="45%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={3}
                    >
                      {charts.gender_distribution.map((entry, idx) => (
                        <Cell
                          key={entry.gender}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} (${item.payload.percentage}%)`,
                        name,
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </section>

          {/* Row 3: Appointment Status, Top Performing Departments, Admission vs Discharge */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <ChartCard
              title="6. Appointment Status Analysis"
              subtitle="Completion vs. cancellation & no-show mix"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.appointment_status}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="45%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {charts.appointment_status.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#94a3b8'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} (${item.payload.percentage}%)`,
                        name,
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="7. Top-Performing Departments"
              subtitle="Ranked by total revenue & composite performance index"
            >
              <div className="space-y-3 pt-1">
                {charts.top_departments.map((dept, index) => {
                  const maxRev = charts.top_departments[0]?.revenue || 1;
                  const widthPct = Math.round((dept.revenue / maxRev) * 100);
                  return (
                    <div key={dept.department} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {index + 1}. {dept.department}
                        </span>
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {currencyFmt(dept.revenue)}{' '}
                          <span className="text-[11px] font-medium text-teal-600">
                            ({dept.performance_score} pts)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-500 to-sky-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </ChartCard>

            <ChartCard
              title="8. Admission & Discharge Trends"
              subtitle="Monthly inpatient intake vs. completed discharges"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.admission_discharge_trends} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="admissions"
                      name="Admissions"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="discharges"
                      name="Discharges"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </section>
        </>
      ) : null}
    </div>
  );
}
