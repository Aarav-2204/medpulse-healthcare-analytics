import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api/client';

const DEPARTMENT_OPTIONS = [
  'Cardiology',
  'Neurology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Emergency',
];

const INITIAL_FORM = {
  full_name: '',
  age: 42,
  gender: 'Female',
  department: 'Cardiology',
  doctor_id: '',
  admission_date: '2026-12-16',
  discharge_date: '',
  status: 'Admitted',
  diagnosis: '',
  billing_amount: 4500,
  payment_status: 'Pending',
  city: 'Boston',
  phone: '+1 (617) 555-0148',
};

export default function PatientModal({ isOpen, initialData, onClose, onSave }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [doctors, setDoctors] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    api
      .getDoctors({ department: form.department })
      .then((res) => {
        const list = res.items || [];
        setDoctors(list);
      })
      .catch(() => setDoctors([]));
  }, [isOpen, form.department]);

  useEffect(() => {
    if (initialData) {
      setForm({
        full_name: initialData.patient_name || '',
        age: initialData.age ?? 42,
        gender: initialData.gender || 'Female',
        department: initialData.department || 'Cardiology',
        doctor_id: initialData.doctor_id ?? '',
        admission_date: initialData.admission_date || '2026-12-16',
        discharge_date: initialData.discharge_date || '',
        status: initialData.status || 'Admitted',
        diagnosis: initialData.diagnosis || '',
        billing_amount: initialData.billing_amount ?? 0,
        payment_status: initialData.payment_status || 'Pending',
        city: initialData.city || 'Boston',
        phone: initialData.phone || '+1 (617) 555-0148',
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError('');
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.full_name.trim() || !form.diagnosis.trim()) {
      setError('Patient name and diagnosis are required.');
      return;
    }
    if (form.discharge_date && form.discharge_date < form.admission_date) {
      setError('Discharge date cannot be earlier than admission date.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        age: Number(form.age),
        doctor_id: form.doctor_id ? Number(form.doctor_id) : null,
        billing_amount: Number(form.billing_amount),
        discharge_date: form.discharge_date ? form.discharge_date : null,
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save patient record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {initialData ? `Edit Record — ${initialData.patient_id}` : 'New Patient Admission'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Patient Full Name
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g., Evelyn Carter"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Age</label>
              <input
                type="number"
                min="0"
                max="120"
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value, doctor_id: '' })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                {DEPARTMENT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Attending Doctor
              </label>
              <select
                value={form.doctor_id}
                onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="">Auto-assign ({form.department})</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} ({d.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="Admitted">Admitted</option>
                <option value="Discharged">Discharged</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Admission Date
              </label>
              <input
                type="date"
                required
                value={form.admission_date}
                onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Discharge Date (Optional)
              </label>
              <input
                type="date"
                value={form.discharge_date}
                onChange={(e) => setForm({ ...form, discharge_date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Primary Diagnosis
              </label>
              <input
                type="text"
                required
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                placeholder="e.g., Acute Coronary Syndrome"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Billing Amount ($)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.billing_amount}
                onChange={(e) => setForm({ ...form, billing_amount: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Status
              </label>
              <select
                value={form.payment_status}
                onChange={(e) => setForm({ ...form, payment_status: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Partial">Partial</option>
                <option value="Insurance Claim">Insurance Claim</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialData ? 'Save Changes' : 'Create Admission'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
