import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CalendarCheck,
  DollarSign,
  Edit3,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';
import DoctorModal from '../components/DoctorModal';
import { DEPARTMENTS } from '../components/FilterBar';

const currencyFmt = (val) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [department, setDepartment] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(t);
  }, [search]);

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDoctors({
        department,
        status: statusFilter,
        search: debouncedSearch,
      });
      setDoctors(res.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load doctors directory.');
    } finally {
      setLoading(false);
    }
  }, [department, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleSave = async (payload) => {
    if (editingDoctor) {
      await api.updateDoctor(editingDoctor.id, payload);
    } else {
      await api.createDoctor(payload);
    }
    await fetchDoctors();
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove ${doc.full_name} (${doc.doctor_code})?`)) return;
    setError('');
    try {
      await api.deleteDoctor(doc.id);
      await fetchDoctors();
    } catch (err) {
      setError(err.message || 'Could not remove doctor.');
    }
  };

  const activeCount = doctors.filter((d) => d.status === 'Active').length;
  const avgFee =
    doctors.length > 0
      ? Math.round(doctors.reduce((sum, d) => sum + d.consultation_fee, 0) / doctors.length)
      : 0;
  const avgExp =
    doctors.length > 0
      ? (doctors.reduce((sum, d) => sum + d.experience_years, 0) / doctors.length).toFixed(1)
      : '0';

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Physicians</span>
            <Stethoscope className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {doctors.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active On Duty</span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {activeCount}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Avg. Experience</span>
            <Award className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {avgExp} yrs
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Avg. Consultation Fee</span>
            <DollarSign className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {currencyFmt(avgFee)}
          </div>
        </div>
      </section>

      {/* Toolbar: Search, Filters & Add Doctor Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, code, or specialty..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Departments' : d}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>

        <button
          onClick={() => {
            setEditingDoctor(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add New Doctor
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Doctors Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
          No doctors matched your filter criteria.
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-300 hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-teal-700 tabular-nums">
                      {doc.doctor_code} · {doc.department}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {doc.full_name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">{doc.specialization}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                      doc.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-amber-200'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500">Experience</div>
                    <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                      {doc.experience_years} yrs
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Consult Fee</div>
                    <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                      {currencyFmt(doc.consultation_fee)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Encounters</div>
                    <div className="mt-0.5 font-bold text-slate-900 tabular-nums inline-flex items-center gap-1">
                      <CalendarCheck className="h-3 w-3 text-teal-600" />
                      {doc.admissions_count + doc.appointments_count}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-400 tabular-nums">
                  {doc.admissions_count} admissions · {doc.appointments_count} visits
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingDoctor(doc);
                      setModalOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                    title="Edit doctor"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(doc)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove doctor"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      <DoctorModal
        isOpen={modalOpen}
        initialData={editingDoctor}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
