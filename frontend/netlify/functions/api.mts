import crypto from 'node:crypto';
import type { Config } from '@netlify/functions';
import * as XLSX from 'xlsx';
import {
  hashPassword,
  loadDB,
  saveDB,
  verifyPassword,
  type AdminUserRec,
  type HealthcareDB,
} from './store';

const JWT_SECRET =
  (typeof Netlify !== 'undefined' && Netlify.env.get('JWT_SECRET_KEY')) ||
  'medpulse-netlify-serverless-secret-2026';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url');
}

function createToken(user: AdminUserRec): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(
    JSON.stringify({
      sub: user.username,
      role: user.role,
      name: user.full_name,
      iat: now,
      exp: now + 720 * 60,
    })
  );
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

function verifyToken(req: Request, db: HealthcareDB): AdminUserRec | null {
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${parts[0]}.${parts[1]}`)
    .digest('base64url');
  if (expected !== parts[2]) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (Number(payload.exp || 0) < Math.floor(Date.now() / 1000)) return null;
    return db.users.find((u) => u.username === payload.sub && u.is_active) || null;
  } catch {
    return null;
  }
}

function jsonErr(detail: string, status = 400): Response {
  return Response.json({ detail }, { status });
}

function calcLosDays(admDate: string, disDate: string | null): number {
  const end = disDate || '2026-12-16';
  const diff = Math.round((Date.parse(end) - Date.parse(admDate)) / 86400000);
  return Math.max(1, diff);
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  return `${MONTH_NAMES[Math.max(0, Number(m) - 1)]} ${y}`;
}

function computeOverview(db: HealthcareDB, params: URLSearchParams) {
  const start = params.get('start_date') || '';
  const end = params.get('end_date') || '';
  const dept = params.get('department') || '';
  const gender = params.get('gender') || '';
  const status = params.get('status') || '';

  const patMap = new Map(db.patients.map((p) => [p.id, p]));
  const admMap = new Map(db.admissions.map((a) => [a.id, a]));

  const admissions = db.admissions.filter((a) => {
    const p = patMap.get(a.patient_id);
    if (dept && dept !== 'All' && a.department !== dept) return false;
    if (gender && gender !== 'All' && p?.gender !== gender) return false;
    if (status && status !== 'All' && a.status !== status) return false;
    if (start && a.admission_date < start) return false;
    if (end && a.admission_date > end) return false;
    return true;
  });

  const appointments = db.appointments.filter((a) => {
    const p = patMap.get(a.patient_id);
    if (dept && dept !== 'All' && a.department !== dept) return false;
    if (gender && gender !== 'All' && p?.gender !== gender) return false;
    if (start && a.appointment_date < start) return false;
    if (end && a.appointment_date > end) return false;
    return true;
  });

  const billing = db.billing.filter((b) => {
    const p = patMap.get(b.patient_id);
    const adm = b.admission_id ? admMap.get(b.admission_id) : null;
    if (dept && dept !== 'All' && b.department !== dept) return false;
    if (gender && gender !== 'All' && p?.gender !== gender) return false;
    if (status && status !== 'All' && adm?.status !== status) return false;
    if (start && b.billing_date < start) return false;
    if (end && b.billing_date > end) return false;
    return true;
  });

  let patients = db.patients.filter((p) => (!gender || gender === 'All' ? true : p.gender === gender));
  if (start || end || (dept && dept !== 'All') || (status && status !== 'All')) {
    const activeIds = new Set<number>();
    admissions.forEach((a) => activeIds.add(a.patient_id));
    if (!status || status === 'All') appointments.forEach((a) => activeIds.add(a.patient_id));
    patients = patients.filter((p) => activeIds.has(p.id));
  }

  const totalPatients = patients.length;
  const totalAppointments = appointments.length;
  const totalAdmissions = admissions.length;
  const totalRevenue = Math.round(billing.reduce((s, b) => s + b.billing_amount, 0) * 100) / 100;
  const avgAge = totalPatients
    ? Math.round((patients.reduce((s, p) => s + p.age, 0) / totalPatients) * 10) / 10
    : 0;
  const avgLos = totalAdmissions
    ? Math.round(
        (admissions.reduce((s, a) => s + calcLosDays(a.admission_date, a.discharge_date), 0) /
          totalAdmissions) *
          10
      ) / 10
    : 0;
  const totalEnc = totalAppointments + totalAdmissions;
  const admissionRate = totalEnc ? Math.round((totalAdmissions / totalEnc) * 1000) / 10 : 0;

  const admMonthCounts = new Map<string, number>();
  const disMonthCounts = new Map<string, number>();
  for (const a of admissions) {
    const mk = a.admission_date.slice(0, 7);
    admMonthCounts.set(mk, (admMonthCounts.get(mk) || 0) + 1);
    if (a.discharge_date) {
      const dk = a.discharge_date.slice(0, 7);
      disMonthCounts.set(dk, (disMonthCounts.get(dk) || 0) + 1);
    }
  }
  const admKeys = Array.from(admMonthCounts.keys()).sort();
  const monthlyAdmissions = admKeys.map((mk) => ({
    month_key: mk,
    month: monthLabel(mk),
    admissions: admMonthCounts.get(mk) || 0,
  }));
  const admissionDischargeTrends = admKeys.map((mk) => ({
    month_key: mk,
    month: monthLabel(mk),
    admissions: admMonthCounts.get(mk) || 0,
    discharges: disMonthCounts.get(mk) || 0,
  }));

  const revMonths = new Map<string, { rev: number; ins: number; cnt: number }>();
  for (const b of billing) {
    const mk = b.billing_date.slice(0, 7);
    const cur = revMonths.get(mk) || { rev: 0, ins: 0, cnt: 0 };
    cur.rev += b.billing_amount;
    cur.ins += b.insurance_covered;
    cur.cnt += 1;
    revMonths.set(mk, cur);
  }
  const monthlyRevenue = Array.from(revMonths.keys())
    .sort()
    .map((mk) => {
      const v = revMonths.get(mk)!;
      return {
        month_key: mk,
        month: monthLabel(mk),
        revenue: Math.round(v.rev * 100) / 100,
        insurance: Math.round(v.ins * 100) / 100,
        invoices: v.cnt,
      };
    });

  const deptDistribution = db.departments
    .map((d) => {
      const inSet = new Set(admissions.filter((a) => a.department === d.name).map((a) => a.patient_id));
      const outSet = new Set(appointments.filter((a) => a.department === d.name).map((a) => a.patient_id));
      const unionSet = new Set([...inSet, ...outSet]);
      return {
        department: d.name,
        patients: unionSet.size,
        inpatients: inSet.size,
        outpatients: outSet.size,
      };
    })
    .filter((d) => d.patients > 0 || !dept || dept === 'All' || d.department === dept)
    .sort((a, b) => b.patients - a.patients);

  const ageBins: Array<[string, number, number]> = [
    ['0-17', 0, 17],
    ['18-34', 18, 34],
    ['35-49', 35, 49],
    ['50-64', 50, 64],
    ['65+', 65, 200],
  ];
  const ageGroups = ageBins.map(([label, min, max]) => {
    const cnt = patients.filter((p) => p.age >= min && p.age <= max).length;
    return {
      age_group: label,
      patients: cnt,
      percentage: totalPatients ? Math.round((cnt / totalPatients) * 1000) / 10 : 0,
    };
  });

  const genderDistribution = (['Female', 'Male', 'Other'] as const)
    .map((g) => {
      const cnt = patients.filter((p) => p.gender === g).length;
      return {
        gender: g,
        count: cnt,
        percentage: totalPatients ? Math.round((cnt / totalPatients) * 1000) / 10 : 0,
      };
    })
    .filter((g) => g.count > 0);

  const appointmentStatus = (['Completed', 'Scheduled', 'Cancelled', 'No-Show'] as const).map((s) => {
    const cnt = appointments.filter((a) => a.status === s).length;
    return {
      status: s,
      count: cnt,
      percentage: totalAppointments ? Math.round((cnt / totalAppointments) * 1000) / 10 : 0,
    };
  });

  const topDepartments = db.departments
    .map((d) => {
      const dBill = billing.filter((b) => b.department === d.name);
      const dAdm = admissions.filter((a) => a.department === d.name);
      const dApt = appointments.filter((a) => a.department === d.name);
      const rev = Math.round(dBill.reduce((s, b) => s + b.billing_amount, 0) * 100) / 100;
      const compRate = dApt.length
        ? Math.round((dApt.filter((a) => a.status === 'Completed').length / dApt.length) * 1000) / 10
        : 0;
      const dLos = dAdm.length
        ? Math.round(
            (dAdm.reduce((s, a) => s + calcLosDays(a.admission_date, a.discharge_date), 0) /
              dAdm.length) *
              10
          ) / 10
        : 0;
      const perf = Math.round(Math.min(99, 55 + compRate * 0.35 + Math.min(15, dAdm.length * 0.12)) * 10) / 10;
      return {
        department: d.name,
        revenue: rev,
        admissions: dAdm.length,
        appointments: dApt.length,
        completion_rate: compRate,
        avg_los: dLos,
        performance_score: perf,
      };
    })
    .filter((d) => d.revenue > 0 || d.admissions > 0 || d.appointments > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const mom = (arr: number[]) => {
    const clean = arr.length > 2 ? arr.slice(0, -1) : arr;
    if (clean.length < 2 || clean[clean.length - 2] === 0) return 0;
    return Math.round(((clean[clean.length - 1] - clean[clean.length - 2]) / clean[clean.length - 2]) * 1000) / 10;
  };

  return {
    kpis: {
      total_patients: totalPatients,
      total_appointments: totalAppointments,
      total_revenue: totalRevenue,
      avg_patient_age: avgAge,
      avg_length_of_stay: avgLos,
      admission_rate: admissionRate,
      total_admissions: totalAdmissions,
      trends: {
        admissions_mom: mom(monthlyAdmissions.map((m) => m.admissions)),
        revenue_mom: mom(monthlyRevenue.map((m) => m.revenue)),
      },
    },
    charts: {
      monthly_admissions: monthlyAdmissions,
      monthly_revenue: monthlyRevenue,
      department_distribution: deptDistribution,
      age_groups: ageGroups,
      gender_distribution: genderDistribution,
      appointment_status: appointmentStatus,
      top_departments: topDepartments,
      admission_discharge_trends: admissionDischargeTrends,
    },
  };
}

function computeDepartments(db: HealthcareDB, params: URLSearchParams) {
  const start = params.get('start_date') || '';
  const end = params.get('end_date') || '';

  const departments = db.departments
    .map((d) => {
      const dAdm = db.admissions.filter(
        (a) => a.department === d.name && (!start || a.admission_date >= start) && (!end || a.admission_date <= end)
      );
      const dApt = db.appointments.filter(
        (a) => a.department === d.name && (!start || a.appointment_date >= start) && (!end || a.appointment_date <= end)
      );
      const dBill = db.billing.filter(
        (b) => b.department === d.name && (!start || b.billing_date >= start) && (!end || b.billing_date <= end)
      );

      const uniquePts = new Set([...dAdm.map((a) => a.patient_id), ...dApt.map((a) => a.patient_id)]).size;
      const rev = Math.round(dBill.reduce((s, b) => s + b.billing_amount, 0) * 100) / 100;
      const activeIn = dAdm.filter((a) => a.status === 'Admitted' || a.status === 'Critical').length;
      const occ = dAdm.length ? Math.round(Math.min(100, (activeIn / Math.max(1, d.bed_capacity)) * 100 + 48) * 10) / 10 : 0;
      const avgLos = dAdm.length
        ? Math.round((dAdm.reduce((s, a) => s + calcLosDays(a.admission_date, a.discharge_date), 0) / dAdm.length) * 10) / 10
        : 0;
      const compRate = dApt.length ? Math.round((dApt.filter((a) => a.status === 'Completed').length / dApt.length) * 1000) / 10 : 0;
      const cancelRate = dApt.length
        ? Math.round((dApt.filter((a) => a.status === 'Cancelled' || a.status === 'No-Show').length / dApt.length) * 1000) / 10
        : 0;
      const months = new Set(dBill.map((b) => b.billing_date.slice(0, 7))).size || 1;
      const targetAtt = Math.round((rev / (d.target_monthly_revenue * months)) * 1000) / 10;
      const perf = Math.round(
        Math.min(99.5, 0.45 * Math.min(100, targetAtt) + 0.35 * compRate + 0.2 * Math.max(0, 100 - cancelRate * 2)) * 10
      ) / 10;

      return {
        code: d.code,
        department: d.name,
        head_doctor: d.head_doctor,
        doctor_count: db.doctors.filter((doc) => doc.department === d.name).length,
        bed_capacity: d.bed_capacity,
        bed_occupancy_pct: occ,
        patient_count: uniquePts,
        admission_count: dAdm.length,
        appointment_count: dApt.length,
        revenue: rev,
        target_attainment_pct: targetAtt,
        avg_los: avgLos,
        completion_rate: compRate,
        cancellation_rate: cancelRate,
        performance_score: perf,
        monthly_trend: [],
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  return { departments };
}

function computeInsights(db: HealthcareDB) {
  const ov = computeOverview(db, new URLSearchParams());
  const depts = computeDepartments(db, new URLSearchParams()).departments;

  const hGrowth = db.departments
    .map((d) => {
      const dAdm = db.admissions.filter((a) => a.department === d.name);
      const h1 = dAdm.filter((a) => Number(a.admission_date.slice(5, 7)) <= 6).length;
      const h2 = dAdm.filter((a) => Number(a.admission_date.slice(5, 7)) > 6).length;
      const pct = h1 ? Math.round(((h2 - h1) / h1) * 1000) / 10 : 0;
      return { name: d.name, h1, h2, pct };
    })
    .sort((a, b) => b.pct - a.pct);

  const topG = hGrowth[0];
  const topRev = depts[0];
  const worstCancel = [...depts].sort((a, b) => b.cancellation_rate - a.cancellation_rate)[0];
  const longestLos = [...depts].sort((a, b) => b.avg_los - a.avg_los)[0];

  const revVals = ov.charts.monthly_revenue.slice(0, -1).map((m) => m.revenue);
  const meanRev = revVals.length ? revVals.reduce((a, b) => a + b, 0) / revVals.length : 0;

  return {
    engine: 'MedPulse Statistical AI Engine (Netlify Serverless)',
    executive_summary: {
      headline: '2026 Hospital Clinical & Financial Performance Executive Brief',
      narrative: `Across ${ov.kpis.total_patients.toLocaleString()} active patients, ${ov.kpis.total_appointments.toLocaleString()} appointments, and ${ov.kpis.total_admissions.toLocaleString()} inpatient admissions, the hospital generated $${ov.kpis.total_revenue.toLocaleString()} in cumulative revenue. ${topRev?.department} led revenue volume, while Q4 outpatient cancellations represent the primary optimization lever.`,
      highlights: [
        { label: 'Active Patient Cohort', value: ov.kpis.total_patients.toLocaleString() },
        { label: 'Total Admissions', value: ov.kpis.total_admissions.toLocaleString() },
        { label: 'Cumulative Revenue', value: `$${Math.round(ov.kpis.total_revenue).toLocaleString()}` },
        { label: 'Mean Patient Age', value: `${ov.kpis.avg_patient_age} yrs` },
      ],
    },
    insights: [
      {
        id: 'adm-growth-leader',
        category: 'Admission Growth',
        severity: topG.pct > 0 ? 'positive' : 'info',
        title: `Rising Inpatient Demand in ${topG.name}`,
        description: `${topG.name} recorded the strongest admission expansion (+${topG.pct}% in H2 vs H1, from ${topG.h1} to ${topG.h2} admissions).`,
        metric_badge: `${topG.pct >= 0 ? '+' : ''}${topG.pct}% H2 vs H1`,
        confidence: 94,
        recommendation: `Allocate additional flex beds and attending shift coverage in ${topG.name} ahead of peak demand.`,
      },
      {
        id: 'rev-momentum',
        category: 'Revenue Dynamics',
        severity: 'positive',
        title: 'Positive Monthly Revenue Momentum',
        description: `Monthly revenue averaged $${Math.round(meanRev).toLocaleString()} across complete months (${ov.kpis.trends.revenue_mom >= 0 ? '+' : ''}${ov.kpis.trends.revenue_mom}% MoM).`,
        metric_badge: `$${Math.round(meanRev).toLocaleString()} avg/mo`,
        confidence: 92,
        recommendation: 'Accelerate insurance claim adjudication in Cardiology and Orthopedics to convert pending receivables.',
      },
      {
        id: 'cancel-trend',
        category: 'Cancellation Alert',
        severity: 'warning',
        title: `Elevated Cancellation & No-Show Rate in ${worstCancel.department}`,
        description: `${worstCancel.department} shows the highest appointment attrition at ${worstCancel.cancellation_rate}% across scheduled visits.`,
        metric_badge: `${worstCancel.cancellation_rate}% in ${worstCancel.department}`,
        confidence: 91,
        recommendation: `Deploy 48-hour automated SMS reminders and waitlist backfill specifically for ${worstCancel.department}.`,
      },
      {
        id: 'los-efficiency',
        category: 'Operational Efficiency',
        severity: 'info',
        title: `Discharge Turnaround Focus: ${longestLos.department}`,
        description: `Average inpatient Length of Stay (LOS) is ${ov.kpis.avg_length_of_stay} days hospital-wide, with ${longestLos.department} averaging ${longestLos.avg_los} days.`,
        metric_badge: `${longestLos.avg_los}d avg LOS`,
        confidence: 89,
        recommendation: `Introduce standardized day-3 discharge planning rounds in ${longestLos.department} to improve bed turnover.`,
      },
    ],
  };
}

function buildPatientRows(db: HealthcareDB, params: URLSearchParams) {
  const patMap = new Map(db.patients.map((p) => [p.id, p]));
  const docMap = new Map(db.doctors.map((d) => [d.id, d]));
  const billByAdm = new Map(
    db.billing.filter((b) => b.admission_id !== null).map((b) => [b.admission_id!, b])
  );

  const search = (params.get('search') || '').trim().toLowerCase();
  const dept = params.get('department') || '';
  const gender = params.get('gender') || '';
  const status = params.get('status') || '';
  const start = params.get('start_date') || '';
  const end = params.get('end_date') || '';

  let rows = db.admissions.map((adm) => {
    const p = patMap.get(adm.patient_id)!;
    const d = docMap.get(adm.doctor_id);
    const b = billByAdm.get(adm.id);
    return {
      id: adm.id,
      patient_id: p.patient_code,
      patient_name: p.full_name,
      age: p.age,
      gender: p.gender,
      blood_group: p.blood_group,
      phone: p.phone,
      city: p.city,
      department: adm.department,
      doctor_id: adm.doctor_id,
      doctor_name: d?.full_name || 'Attending Physician',
      admission_date: adm.admission_date,
      discharge_date: adm.discharge_date,
      length_of_stay: calcLosDays(adm.admission_date, adm.discharge_date),
      status: adm.status,
      diagnosis: adm.diagnosis,
      billing_amount: b ? Math.round(b.billing_amount * 100) / 100 : 0,
      payment_status: b ? b.payment_status : 'Pending',
    };
  });

  if (dept && dept !== 'All') rows = rows.filter((r) => r.department === dept);
  if (gender && gender !== 'All') rows = rows.filter((r) => r.gender === gender);
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  if (start) rows = rows.filter((r) => r.admission_date >= start);
  if (end) rows = rows.filter((r) => r.admission_date <= end);
  if (search) {
    rows = rows.filter(
      (r) =>
        r.patient_id.toLowerCase().includes(search) ||
        r.patient_name.toLowerCase().includes(search) ||
        r.diagnosis.toLowerCase().includes(search) ||
        r.department.toLowerCase().includes(search) ||
        r.doctor_name.toLowerCase().includes(search)
    );
  }
  return rows;
}

export default async function handler(req: Request) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, '') || '/';
  const db = await loadDB();

  // 1. Health
  if (path === '/health' && req.method === 'GET') {
    return Response.json({
      status: 'ok',
      service: 'MedPulse Healthcare Analytics API',
      version: '1.0.0',
      database_backend: 'netlify',
      database_note: 'Connected to Netlify Serverless + Blobs',
      patient_count: db.patients.length,
    });
  }

  // 2. Login
  if (path === '/auth/login' && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
    const user = db.users.find((u) => u.username === (body.username || '').trim());
    if (!user || !verifyPassword(body.password || '', user.password_hash)) {
      return jsonErr('Invalid username or password.', 401);
    }
    return Response.json({
      access_token: createToken(user),
      token_type: 'bearer',
      user: { username: user.username, full_name: user.full_name, role: user.role },
    });
  }

  // Protected routes
  const currentUser = verifyToken(req, db);
  if (!currentUser) {
    return jsonErr('Authentication required. Please log in as an administrator.', 401);
  }

  if (path === '/auth/me' && req.method === 'GET') {
    return Response.json({
      username: currentUser.username,
      full_name: currentUser.full_name,
      role: currentUser.role,
    });
  }

  if (path === '/auth/change-password' && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      current_password?: string;
      new_password?: string;
    };
    if (!verifyPassword(body.current_password || '', currentUser.password_hash)) {
      return jsonErr('Current password is incorrect.', 400);
    }
    if (!body.new_password || body.new_password.length < 6) {
      return jsonErr('New password must be at least 6 characters.', 400);
    }
    currentUser.password_hash = hashPassword(body.new_password);
    await saveDB(db);
    return Response.json({ message: 'Password updated successfully.' });
  }

  // 3. Analytics & Departments
  if (path === '/analytics/overview' && req.method === 'GET') {
    return Response.json(computeOverview(db, url.searchParams));
  }

  if (path === '/departments' && req.method === 'GET') {
    return Response.json(computeDepartments(db, url.searchParams));
  }

  // 4. AI Insights
  if (path === '/insights' && req.method === 'GET') {
    return Response.json(computeInsights(db));
  }

  if (path === '/insights/ask' && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as { question?: string };
    const q = (body.question || '').toLowerCase();
    const ov = computeOverview(db, new URLSearchParams());
    const topD = ov.charts.top_departments[0];
    let answer = `Hospital snapshot: ${ov.kpis.total_patients} patients, ${ov.kpis.total_appointments} appointments, ${ov.kpis.total_admissions} admissions, and $${ov.kpis.total_revenue.toLocaleString()} revenue.`;
    if (q.includes('revenue') || q.includes('earning')) {
      answer = `Total hospital revenue is $${ov.kpis.total_revenue.toLocaleString()}. Highest-earning department: ${topD?.department} ($${topD?.revenue.toLocaleString()}).`;
    } else if (q.includes('cancel') || q.includes('no-show') || q.includes('appointment')) {
      const c = ov.charts.appointment_status.find((s) => s.status === 'Cancelled');
      const ns = ov.charts.appointment_status.find((s) => s.status === 'No-Show');
      answer = `Out of ${ov.kpis.total_appointments} appointments, ${c?.count || 0} (${c?.percentage || 0}%) were cancelled and ${ns?.count || 0} (${ns?.percentage || 0}%) were no-shows.`;
    } else if (q.includes('stay') || q.includes('los')) {
      answer = `Average inpatient length of stay is ${ov.kpis.avg_length_of_stay} days across ${ov.kpis.total_admissions} admissions.`;
    } else if (q.includes('age') || q.includes('demographic')) {
      const topAg = [...ov.charts.age_groups].sort((a, b) => b.patients - a.patients)[0];
      answer = `Average patient age is ${ov.kpis.avg_patient_age} years. Largest bracket: ${topAg?.age_group} (${topAg?.patients} patients, ${topAg?.percentage}%).`;
    }
    return Response.json({ question: body.question || '', answer });
  }

  // 5. Patients CRUD
  if (path === '/patients' && req.method === 'GET') {
    const rows = buildPatientRows(db, url.searchParams);
    const sortBy = url.searchParams.get('sort_by') || 'admission_date';
    const sortOrder = url.searchParams.get('sort_order') || 'desc';
    const dir = sortOrder === 'asc' ? 1 : -1;

    rows.sort((a: any, b: any) => {
      const va = a[sortBy] ?? '';
      const vb = b[sortBy] ?? '';
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });

    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size') || 12)));
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const items = rows.slice((page - 1) * pageSize, page * pageSize);

    return Response.json({ items, total, page, page_size: pageSize, total_pages: totalPages });
  }

  if (path === '/patients' && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as any;
    if (!body.full_name || !body.diagnosis || !body.department || !body.admission_date) {
      return jsonErr('Missing required patient fields.', 400);
    }
    if (body.discharge_date && body.discharge_date < body.admission_date) {
      return jsonErr('Discharge date cannot be earlier than admission date.', 422);
    }
    const doc = body.doctor_id
      ? db.doctors.find((d) => d.id === Number(body.doctor_id) && d.department === body.department)
      : db.doctors.find((d) => d.department === body.department);
    if (!doc) return jsonErr('No valid doctor found for the selected department.', 400);

    const nextPatId = Math.max(0, ...db.patients.map((p) => p.id)) + 1;
    const newPat = {
      id: nextPatId,
      patient_code: `PAT-${1000 + nextPatId}`,
      full_name: String(body.full_name).trim(),
      age: Number(body.age || 35),
      gender: body.gender || 'Female',
      blood_group: body.blood_group || 'O+',
      phone: body.phone || '+1 (555) 010-9900',
      city: body.city || 'Boston',
    };
    db.patients.push(newPat);

    const nextAdmId = Math.max(0, ...db.admissions.map((a) => a.id)) + 1;
    const status = body.discharge_date && body.status === 'Admitted' ? 'Discharged' : body.status || 'Admitted';
    const newAdm = {
      id: nextAdmId,
      admission_code: `ADM-${20260000 + nextAdmId}`,
      patient_id: nextPatId,
      doctor_id: doc.id,
      department: body.department,
      admission_date: body.admission_date,
      discharge_date: body.discharge_date || null,
      status,
      diagnosis: String(body.diagnosis).trim(),
      ward_bed: `${body.department.slice(0, 4).toUpperCase()}-${100 + (nextAdmId % 300)}`,
    };
    db.admissions.push(newAdm);

    const nextBillId = Math.max(0, ...db.billing.map((b) => b.id)) + 1;
    const amt = Math.round(Number(body.billing_amount || 0) * 100) / 100;
    db.billing.push({
      id: nextBillId,
      invoice_code: `INV-${20260000 + nextBillId}`,
      patient_id: nextPatId,
      admission_id: nextAdmId,
      department: body.department,
      billing_amount: amt,
      insurance_covered: Math.round(amt * 0.65 * 100) / 100,
      payment_status: body.payment_status || 'Pending',
      billing_date: body.discharge_date || body.admission_date,
    });
    await saveDB(db);

    return Response.json(
      {
        id: newAdm.id,
        patient_id: newPat.patient_code,
        patient_name: newPat.full_name,
        age: newPat.age,
        gender: newPat.gender,
        blood_group: newPat.blood_group,
        phone: newPat.phone,
        city: newPat.city,
        department: newAdm.department,
        doctor_id: doc.id,
        doctor_name: doc.full_name,
        admission_date: newAdm.admission_date,
        discharge_date: newAdm.discharge_date,
        length_of_stay: calcLosDays(newAdm.admission_date, newAdm.discharge_date),
        status: newAdm.status,
        diagnosis: newAdm.diagnosis,
        billing_amount: amt,
        payment_status: body.payment_status || 'Pending',
      },
      { status: 201 }
    );
  }

  const patMatch = path.match(/^\/patients\/(\d+)$/);
  if (patMatch) {
    const admId = Number(patMatch[1]);
    const adm = db.admissions.find((a) => a.id === admId);
    if (!adm) return jsonErr('Admission record not found.', 404);

    if (req.method === 'PUT') {
      const body = (await req.json().catch(() => ({}))) as any;
      const pat = db.patients.find((p) => p.id === adm.patient_id)!;
      const bill = db.billing.find((b) => b.admission_id === adm.id);
      if (body.full_name !== undefined) pat.full_name = String(body.full_name).trim();
      if (body.age !== undefined) pat.age = Number(body.age);
      if (body.gender !== undefined) pat.gender = body.gender;
      if (body.department !== undefined) {
        adm.department = body.department;
        if (bill) bill.department = body.department;
      }
      if (body.doctor_id) {
        const chosen = db.doctors.find((d) => d.id === Number(body.doctor_id));
        if (!chosen || chosen.department !== adm.department) {
          return jsonErr('Selected doctor does not belong to this department.', 400);
        }
        adm.doctor_id = chosen.id;
      }
      const nextAdm = body.admission_date || adm.admission_date;
      const nextDis = body.discharge_date !== undefined ? body.discharge_date : adm.discharge_date;
      if (nextDis && nextDis < nextAdm) return jsonErr('Discharge date cannot precede admission date.', 400);
      adm.admission_date = nextAdm;
      adm.discharge_date = nextDis || null;
      if (body.status !== undefined) adm.status = body.status;
      if (body.diagnosis !== undefined) adm.diagnosis = String(body.diagnosis).trim();
      if (bill) {
        if (body.billing_amount !== undefined) bill.billing_amount = Number(body.billing_amount);
        if (body.payment_status !== undefined) bill.payment_status = body.payment_status;
      }
      await saveDB(db);
      const doc = db.doctors.find((d) => d.id === adm.doctor_id);
      return Response.json({
        id: adm.id,
        patient_id: pat.patient_code,
        patient_name: pat.full_name,
        age: pat.age,
        gender: pat.gender,
        blood_group: pat.blood_group,
        phone: pat.phone,
        city: pat.city,
        department: adm.department,
        doctor_id: adm.doctor_id,
        doctor_name: doc?.full_name || 'Attending Physician',
        admission_date: adm.admission_date,
        discharge_date: adm.discharge_date,
        length_of_stay: calcLosDays(adm.admission_date, adm.discharge_date),
        status: adm.status,
        diagnosis: adm.diagnosis,
        billing_amount: bill ? bill.billing_amount : 0,
        payment_status: bill ? bill.payment_status : 'Pending',
      });
    }

    if (req.method === 'DELETE') {
      db.admissions = db.admissions.filter((a) => a.id !== admId);
      db.billing = db.billing.filter((b) => b.admission_id !== admId);
      await saveDB(db);
      return Response.json({ message: 'Admission record deleted successfully.' });
    }
  }

  // 6. Doctors CRUD
  if (path === '/doctors' && req.method === 'GET') {
    const dept = url.searchParams.get('department') || '';
    const status = url.searchParams.get('status') || '';
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();

    const items = db.doctors
      .filter((d) => {
        if (dept && dept !== 'All' && d.department !== dept) return false;
        if (status && status !== 'All' && d.status !== status) return false;
        if (
          search &&
          !d.doctor_code.toLowerCase().includes(search) &&
          !d.full_name.toLowerCase().includes(search) &&
          !d.specialization.toLowerCase().includes(search) &&
          !d.department.toLowerCase().includes(search)
        ) {
          return false;
        }
        return true;
      })
      .map((d) => ({
        ...d,
        admissions_count: db.admissions.filter((a) => a.doctor_id === d.id).length,
        appointments_count: db.appointments.filter((a) => a.doctor_id === d.id).length,
      }))
      .sort((a, b) => a.department.localeCompare(b.department) || a.full_name.localeCompare(b.full_name));

    return Response.json({ items, total: items.length });
  }

  if (path === '/doctors' && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as any;
    if (!body.full_name || !body.department || !body.specialization) {
      return jsonErr('Doctor name, department, and specialization are required.', 400);
    }
    const nextId = Math.max(0, ...db.doctors.map((d) => d.id)) + 1;
    let fullName = String(body.full_name).trim();
    if (!fullName.toLowerCase().startsWith('dr.')) fullName = `Dr. ${fullName}`;
    const newDoc = {
      id: nextId,
      doctor_code: `DOC-${String(nextId).padStart(3, '0')}`,
      full_name: fullName,
      department: body.department,
      specialization: String(body.specialization).trim(),
      experience_years: Number(body.experience_years ?? 5),
      consultation_fee: Math.round(Number(body.consultation_fee ?? 175) * 100) / 100,
      status: body.status || 'Active',
    };
    db.doctors.push(newDoc);
    await saveDB(db);
    return Response.json({ ...newDoc, admissions_count: 0, appointments_count: 0 }, { status: 201 });
  }

  const docMatch = path.match(/^\/doctors\/(\d+)$/);
  if (docMatch) {
    const docId = Number(docMatch[1]);
    const doc = db.doctors.find((d) => d.id === docId);
    if (!doc) return jsonErr('Doctor not found.', 404);

    if (req.method === 'PUT') {
      const body = (await req.json().catch(() => ({}))) as any;
      if (body.full_name !== undefined) doc.full_name = String(body.full_name).trim();
      if (body.department !== undefined) doc.department = body.department;
      if (body.specialization !== undefined) doc.specialization = String(body.specialization).trim();
      if (body.experience_years !== undefined) doc.experience_years = Number(body.experience_years);
      if (body.consultation_fee !== undefined) doc.consultation_fee = Number(body.consultation_fee);
      if (body.status !== undefined) doc.status = body.status;
      await saveDB(db);
      return Response.json({
        ...doc,
        admissions_count: db.admissions.filter((a) => a.doctor_id === doc.id).length,
        appointments_count: db.appointments.filter((a) => a.doctor_id === doc.id).length,
      });
    }

    if (req.method === 'DELETE') {
      const hasLinked =
        db.admissions.some((a) => a.doctor_id === docId) ||
        db.appointments.some((a) => a.doctor_id === docId);
      if (hasLinked) {
        return jsonErr(
          "Cannot delete a doctor with existing patient admissions or appointments. Set status to 'On Leave' instead.",
          400
        );
      }
      db.doctors = db.doctors.filter((d) => d.id !== docId);
      await saveDB(db);
      return Response.json({ message: 'Doctor removed successfully.' });
    }
  }

  // 7. Exports (CSV & Excel)
  if (path === '/export/patients/csv' || path === '/export/patients/xlsx') {
    const rows = buildPatientRows(db, url.searchParams).map((r) => ({
      'Patient ID': r.patient_id,
      'Patient Name': r.patient_name,
      Age: r.age,
      Gender: r.gender,
      Department: r.department,
      'Attending Doctor': r.doctor_name,
      'Admission Date': r.admission_date,
      'Discharge Date': r.discharge_date || 'Inpatient',
      'Length of Stay (Days)': r.length_of_stay,
      Status: r.status,
      Diagnosis: r.diagnosis,
      'Billing Amount ($)': r.billing_amount,
      'Payment Status': r.payment_status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    if (path.endsWith('/csv')) {
      const csv = XLSX.utils.sheet_to_csv(ws);
      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="patients_report.csv"',
        },
      });
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Patient Records');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    return new Response(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="patients_report.xlsx"',
      },
    });
  }

  if (path === '/export/analytics/csv' || path === '/export/analytics/xlsx') {
    const ov = computeOverview(db, url.searchParams);
    const deptData = computeDepartments(db, url.searchParams).departments;
    const kpiRows = [
      { Metric: 'Total Patients', Value: ov.kpis.total_patients },
      { Metric: 'Total Appointments', Value: ov.kpis.total_appointments },
      { Metric: 'Total Hospital Revenue ($)', Value: ov.kpis.total_revenue },
      { Metric: 'Average Patient Age', Value: ov.kpis.avg_patient_age },
      { Metric: 'Average Length of Stay (Days)', Value: ov.kpis.avg_length_of_stay },
      { Metric: 'Patient Admission Rate (%)', Value: ov.kpis.admission_rate },
    ];
    if (path.endsWith('/csv')) {
      const csv =
        '# MedPulse Hospital KPIs\n' +
        XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(kpiRows)) +
        '\n# Department Performance\n' +
        XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(deptData));
      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="hospital_analytics_report.csv"',
        },
      });
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kpiRows), 'Executive KPIs');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ov.charts.monthly_revenue), 'Monthly Revenue');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(deptData), 'Departments');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(computeInsights(db).insights), 'AI Insights');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    return new Response(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="hospital_analytics_report.xlsx"',
      },
    });
  }

  return jsonErr(`Endpoint not found: ${path}`, 404);
}

export const config: Config = {
  path: '/api/*',
};
