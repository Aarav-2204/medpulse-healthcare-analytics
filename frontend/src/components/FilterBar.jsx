import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';

export const DEPARTMENTS = [
  'All',
  'Cardiology',
  'Neurology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Emergency',
];

export const GENDERS = ['All', 'Female', 'Male', 'Other'];
export const PATIENT_STATUSES = ['All', 'Admitted', 'Discharged', 'Critical'];

export default function FilterBar({ filters, onChange, onReset, extraActions }) {
  const update = (field, value) => {
    onChange({ ...filters, [field]: value });
  };

  const hasActiveFilters =
    filters.start_date !== '' ||
    filters.end_date !== '' ||
    filters.department !== 'All' ||
    filters.gender !== 'All' ||
    filters.status !== 'All';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2 self-center pr-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Filter className="h-3.5 w-3.5 text-teal-600" />
          <span>Filters</span>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">From Date</label>
          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => update('start_date', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">To Date</label>
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => update('end_date', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Department</label>
          <select
            value={filters.department}
            onChange={(e) => update('department', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Departments' : d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Gender</label>
          <select
            value={filters.gender}
            onChange={(e) => update('gender', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All Genders' : g}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Patient Status</label>
          <select
            value={filters.status}
            onChange={(e) => update('status', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            {PATIENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Statuses' : s}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}

        {extraActions && <div className="ml-auto flex items-center gap-2">{extraActions}</div>}
      </div>
    </div>
  );
}
