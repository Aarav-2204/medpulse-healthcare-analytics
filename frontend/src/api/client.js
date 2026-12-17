const RAW_API = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/$/, '')
  : '';
const API_BASE = RAW_API
  ? RAW_API.endsWith('/api')
    ? RAW_API
    : `${RAW_API}/api`
  : '/api';

export function getStoredToken() {
  return localStorage.getItem('medpulse_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('medpulse_token', token);
  } else {
    localStorage.removeItem('medpulse_token');
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'All') {
      sp.set(key, String(val));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    setStoredToken(null);
    window.dispatchEvent(new Event('medpulse:unauthorized'));
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody.detail === 'string') {
        detail = errBody.detail;
      } else if (Array.isArray(errBody.detail)) {
        detail = errBody.detail.map((e) => e.msg).join(', ');
      }
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }

  return response.json();
}

export async function downloadFile(path, params = {}, filename = 'report') {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const api = {
  health: () => request('/health'),
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request('/auth/me'),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    }),
  getOverview: (filters) => request(`/analytics/overview${buildQuery(filters)}`),
  getDepartments: (filters) => request(`/departments${buildQuery(filters)}`),
  getInsights: () => request('/insights'),
  askInsights: (question) =>
    request('/insights/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  getPatients: (params) => request(`/patients${buildQuery(params)}`),
  createPatient: (payload) =>
    request('/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePatient: (id, payload) =>
    request(`/patients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePatient: (id) =>
    request(`/patients/${id}`, {
      method: 'DELETE',
    }),
  getDoctors: (params) => request(`/doctors${buildQuery(params)}`),
  createDoctor: (payload) =>
    request('/doctors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDoctor: (id, payload) =>
    request(`/doctors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteDoctor: (id) =>
    request(`/doctors/${id}`, {
      method: 'DELETE',
    }),
  exportPatientsCsv: (params) =>
    downloadFile('/export/patients/csv', params, 'patients_report.csv'),
  exportPatientsExcel: (params) =>
    downloadFile('/export/patients/xlsx', params, 'patients_report.xlsx'),
  exportAnalyticsCsv: (params) =>
    downloadFile('/export/analytics/csv', params, 'hospital_analytics_report.csv'),
  exportAnalyticsExcel: (params) =>
    downloadFile('/export/analytics/xlsx', params, 'hospital_analytics_report.xlsx'),
};
