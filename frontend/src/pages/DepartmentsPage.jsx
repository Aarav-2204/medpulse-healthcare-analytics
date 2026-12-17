import React, { useEffect, useState } from 'react';
import { Award, BedDouble, DollarSign, Stethoscope, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

const currencyFmt = (val) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function DepartmentsPage({ filters }) {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDepartments({
        start_date: filters.start_date,
        end_date: filters.end_date,
      })
      .then((res) => {
        if (active) setDepartments(res.departments || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load department analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters.start_date, filters.end_date]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 6 Department Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {departments.map((dept) => (
          <div
            key={dept.code}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-300 hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                  {dept.code}
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {dept.department}
                </h3>
                <p className="text-xs text-slate-500">Lead: {dept.head_doctor}</p>
              </div>
              <div className="flex flex-col items-end">
                <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 tabular-nums">
                  <Award className="h-3.5 w-3.5" />
                  {dept.performance_score}
                </span>
                <span className="mt-1 text-[10px] text-slate-400">Performance</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50/80 p-3 text-xs">
              <div>
                <div className="flex items-center gap-1 text-slate-500">
                  <Users className="h-3.5 w-3.5 text-teal-600" />
                  Patients
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                  {dept.patient_count.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                  Revenue
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                  {currencyFmt(dept.revenue)}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-slate-500">
                  <BedDouble className="h-3.5 w-3.5 text-sky-600" />
                  Occupancy
                </div>
                <div className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">
                  {dept.bed_occupancy_pct}% ({dept.bed_capacity} beds)
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-slate-500">
                  <Stethoscope className="h-3.5 w-3.5 text-indigo-600" />
                  Avg LOS
                </div>
                <div className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">
                  {dept.avg_los} days
                </div>
              </div>
            </div>

            {/* Target Attainment Progress */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-500">Revenue Target Attainment</span>
                <span className="font-bold text-slate-800 tabular-nums">
                  {dept.target_attainment_pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{ width: `${Math.min(100, dept.target_attainment_pct)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Comparative Charts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Department Revenue & Admission Volume
          </h3>
          <p className="mt-0.5 mb-4 text-xs text-slate-500">
            Financial contribution vs. inpatient throughput
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip
                  formatter={(val, name) =>
                    name === 'Revenue' ? currencyFmt(val) : val
                  }
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="revenue"
                  name="Revenue"
                  fill="#0d9488"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey="admission_count"
                  name="Admissions"
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Completion vs. Cancellation Rate (%)
          </h3>
          <p className="mt-0.5 mb-4 text-xs text-slate-500">
            Outpatient scheduling reliability by department
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="completion_rate"
                  name="Completion Rate %"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="cancellation_rate"
                  name="Cancellation / No-Show %"
                  fill="#f59e0b"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
