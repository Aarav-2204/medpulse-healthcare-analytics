import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import FilterBar from '../components/FilterBar';
import PatientModal from '../components/PatientModal';

const STATUS_BADGE = {
  Admitted: 'bg-sky-50 text-sky-700 ring-sky-200',
  Discharged: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-200',
};

const currencyFmt = (val) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val || 0);

export default function PatientsPage({ filters, onChangeFilters, onResetFilters }) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('admission_date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPatients({
        ...filters,
        search: debouncedSearch,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load patient records.');
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const renderSortIcon = (col) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-teal-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-teal-600" />
    );
  };

  const handleSave = async (payload) => {
    if (editingRow) {
      await api.updatePatient(editingRow.id, payload);
    } else {
      await api.createPatient(payload);
    }
    await fetchPatients();
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete admission record for ${row.patient_name} (${row.patient_id})?`)) {
      return;
    }
    try {
      await api.deletePatient(row.id);
      if (selectedPatient?.id === row.id) setSelectedPatient(null);
      await fetchPatients();
    } catch (err) {
      setError(err.message || 'Failed to delete record.');
    }
  };

  const exportParams = { ...filters, search: debouncedSearch };

  return (
    <div className="space-y-5">
      <FilterBar
        filters={filters}
        onChange={onChangeFilters}
        onReset={() => {
          setSearch('');
          onResetFilters();
        }}
        extraActions={
          <button
            onClick={() => {
              setEditingRow(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Add Patient Admission
          </button>
        }
      />

      {/* Search & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Patient ID, name, diagnosis, or doctor..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 tabular-nums mr-1">
            {data.total.toLocaleString()} records
          </span>
          <button
            onClick={() => api.exportPatientsCsv(exportParams)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            CSV
          </button>
          <button
            onClick={() => api.exportPatientsExcel(exportParams)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {[
                  { key: 'patient_id', label: 'Patient ID' },
                  { key: 'patient_name', label: 'Patient Name' },
                  { key: 'age', label: 'Age' },
                  { key: 'gender', label: 'Gender' },
                  { key: 'department', label: 'Department' },
                  { key: 'admission_date', label: 'Admission Date' },
                  { key: 'discharge_date', label: 'Discharge Date' },
                  { key: null, label: 'Diagnosis' },
                  { key: 'billing_amount', label: 'Billing Amount' },
                  { key: 'status', label: 'Status' },
                ].map((col) => (
                  <th key={col.label} className="whitespace-nowrap px-4 py-3.5">
                    {col.key ? (
                      <button
                        onClick={() => handleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400">
                    Loading patient records...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400">
                    No patient records match your current search or filters.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedPatient(row)}
                    className="cursor-pointer transition hover:bg-teal-50/30"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-teal-700 tabular-nums">
                      {row.patient_id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {row.patient_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                      {row.age}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {row.gender}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700 font-medium">
                      {row.department}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                      {row.admission_date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                      {row.discharge_date || (
                        <span className="italic text-slate-400">Active stay</span>
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-slate-700" title={row.diagnosis}>
                      {row.diagnosis}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900 tabular-nums">
                      {currencyFmt(row.billing_amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                          STATUS_BADGE[row.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingRow(row);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                          title="Edit record"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(row)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
          <div>
            Page <span className="font-semibold text-slate-900">{data.page}</span> of{' '}
            <span className="font-semibold text-slate-900">{data.total_pages}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              disabled={page >= data.total_pages}
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Patient Detail Drawer */}
      {selectedPatient && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-semibold text-teal-700">
                  {selectedPatient.patient_id}
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedPatient.patient_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedPatient.age} yrs · {selectedPatient.gender} · Blood Group{' '}
                  {selectedPatient.blood_group}
                </p>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-4 space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Department</span>
                  <span className="font-semibold text-slate-900">
                    {selectedPatient.department}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Attending Physician</span>
                  <span className="font-semibold text-slate-900">
                    {selectedPatient.doctor_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Diagnosis</span>
                  <span className="font-semibold text-slate-900 text-right max-w-[60%]">
                    {selectedPatient.diagnosis}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Length of Stay</span>
                  <span className="font-semibold text-slate-900">
                    {selectedPatient.length_of_stay} days
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Billing Amount</span>
                  <span className="font-bold text-slate-900">
                    {currencyFmt(selectedPatient.billing_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status</span>
                  <span className="font-semibold text-teal-700">
                    {selectedPatient.payment_status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">City</span>
                  <span className="font-medium text-slate-800">{selectedPatient.city}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-medium text-slate-800">{selectedPatient.phone}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <PatientModal
        isOpen={modalOpen}
        initialData={editingRow}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
