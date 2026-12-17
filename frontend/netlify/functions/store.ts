import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export interface DepartmentRec {
  id: number;
  code: string;
  name: string;
  head_doctor: string;
  bed_capacity: number;
  target_monthly_revenue: number;
}

export interface DoctorRec {
  id: number;
  doctor_code: string;
  full_name: string;
  department: string;
  specialization: string;
  experience_years: number;
  consultation_fee: number;
  status: 'Active' | 'On Leave';
}

export interface PatientRec {
  id: number;
  patient_code: string;
  full_name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  blood_group: string;
  phone: string;
  city: string;
}

export interface AppointmentRec {
  id: number;
  appointment_code: string;
  patient_id: number;
  doctor_id: number;
  department: string;
  appointment_date: string;
  status: 'Completed' | 'Scheduled' | 'Cancelled' | 'No-Show';
  visit_type: string;
  reason: string;
}

export interface AdmissionRec {
  id: number;
  admission_code: string;
  patient_id: number;
  doctor_id: number;
  department: string;
  admission_date: string;
  discharge_date: string | null;
  status: 'Admitted' | 'Discharged' | 'Critical';
  diagnosis: string;
  ward_bed: string;
}

export interface BillingRec {
  id: number;
  invoice_code: string;
  patient_id: number;
  admission_id: number | null;
  department: string;
  billing_amount: number;
  insurance_covered: number;
  payment_status: 'Paid' | 'Pending' | 'Partial' | 'Insurance Claim';
  billing_date: string;
}

export interface AdminUserRec {
  username: string;
  full_name: string;
  role: string;
  password_hash: string;
  is_active: boolean;
}

export interface HealthcareDB {
  departments: DepartmentRec[];
  doctors: DoctorRec[];
  patients: PatientRec[];
  appointments: AppointmentRec[];
  admissions: AdmissionRec[];
  billing: BillingRec[];
  users: AdminUserRec[];
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const digest = crypto.pbkdf2Sync(password, salt, 60_000, 32, 'sha256').toString('hex');
  return `pbkdf2_sha256$${salt}$${digest}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, salt, expected] = stored.split('$');
    if (scheme !== 'pbkdf2_sha256') return false;
    const actual = crypto.pbkdf2Sync(password, salt, 60_000, 32, 'sha256').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  } catch {
    return false;
  }
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const DEPT_META = [
  {
    code: 'CARD',
    name: 'Cardiology',
    head_doctor: 'Dr. Elena Vance',
    bed_capacity: 48,
    target_monthly_revenue: 240000,
    diagnoses: [
      'Acute Coronary Syndrome',
      'Atrial Fibrillation',
      'Congestive Heart Failure',
      'Hypertensive Crisis',
      'Valvular Heart Disease',
    ],
    reasons: [
      'Chest pain evaluation',
      'Echocardiogram follow-up',
      'Arrhythmia consultation',
      'Post-stent checkup',
    ],
    baseBill: [4200, 14500],
    avgLos: 5.2,
  },
  {
    code: 'NEUR',
    name: 'Neurology',
    head_doctor: 'Dr. Marcus Sterling',
    bed_capacity: 36,
    target_monthly_revenue: 185000,
    diagnoses: [
      'Ischemic Stroke',
      'Refractory Epilepsy',
      'Chronic Migraine Disorder',
      'Peripheral Neuropathy',
      'Transient Ischemic Attack',
    ],
    reasons: [
      'EEG diagnostic review',
      'Migraine management',
      'Post-stroke rehabilitation',
      'Seizure medication review',
    ],
    baseBill: [3800, 12800],
    avgLos: 6.1,
  },
  {
    code: 'ORTH',
    name: 'Orthopedics',
    head_doctor: 'Dr. Priya Nair',
    bed_capacity: 42,
    target_monthly_revenue: 210000,
    diagnoses: [
      'Total Knee Arthroplasty',
      'Femoral Neck Fracture',
      'Lumbar Disc Herniation',
      'Rotator Cuff Tear',
      'ACL Reconstruction',
    ],
    reasons: [
      'Joint replacement consult',
      'Post-op mobility check',
      'Sports injury assessment',
      'Spinal MRI follow-up',
    ],
    baseBill: [3500, 13200],
    avgLos: 4.4,
  },
  {
    code: 'PEDI',
    name: 'Pediatrics',
    head_doctor: 'Dr. Hannah Brooks',
    bed_capacity: 38,
    target_monthly_revenue: 135000,
    diagnoses: [
      'Acute Bronchiolitis',
      'Pediatric Asthma Exacerbation',
      'Viral Gastroenteritis',
      'Febrile Seizure',
      'Community-Acquired Pneumonia',
    ],
    reasons: [
      'Pediatric wellness & fever',
      'Asthma inhaler check',
      'Immunization follow-up',
      'Respiratory evaluation',
    ],
    baseBill: [1400, 5200],
    avgLos: 3.1,
  },
  {
    code: 'GMED',
    name: 'General Medicine',
    head_doctor: 'Dr. Samuel Okafor',
    bed_capacity: 56,
    target_monthly_revenue: 165000,
    diagnoses: [
      'Type 2 Diabetes Ketoacidosis',
      'Severe Sepsis Observation',
      'Chronic Kidney Disease Flare',
      'Hypertension & Metabolic Syndrome',
      'Acute Pyelonephritis',
    ],
    reasons: [
      'Chronic disease management',
      'Annual internal medicine exam',
      'Lab panel follow-up',
      'Blood pressure adjustment',
    ],
    baseBill: [1600, 6400],
    avgLos: 3.8,
  },
  {
    code: 'EMER',
    name: 'Emergency',
    head_doctor: 'Dr. Lucas Chen',
    bed_capacity: 40,
    target_monthly_revenue: 225000,
    diagnoses: [
      'Multiple Trauma Stabilization',
      'Acute Appendicitis',
      'Anaphylactic Shock',
      'Acute Respiratory Distress',
      'Severe Dehydration & Syncope',
    ],
    reasons: [
      'Urgent triage evaluation',
      'Acute trauma follow-up',
      'Post-ER observation review',
      'Wound care reassessment',
    ],
    baseBill: [2400, 9800],
    avgLos: 2.6,
  },
];

const FIRST_NAMES = [
  'James', 'Olivia', 'Liam', 'Emma', 'Noah', 'Ava', 'Ethan', 'Sophia',
  'Mason', 'Isabella', 'Lucas', 'Mia', 'Benjamin', 'Charlotte', 'Daniel',
  'Amelia', 'Henry', 'Harper', 'Alexander', 'Evelyn', 'Sebastian', 'Abigail',
  'Michael', 'Emily', 'David', 'Elizabeth', 'Joseph', 'Sofia', 'Matthew',
  'Avery', 'Samuel', 'Ella', 'Jack', 'Scarlett', 'Owen', 'Grace', 'Leo',
  'Chloe', 'Nathan', 'Victoria', 'Aarav', 'Priya', 'Rohan', 'Ananya',
];

const LAST_NAMES = [
  'Anderson', 'Martinez', 'Thompson', 'Garcia', 'Robinson', 'Clark', 'Lewis',
  'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Scott', 'Torres',
  'Nguyen', 'Hill', 'Flores', 'Green', 'Adams', 'Baker', 'Nelson', 'Carter',
  'Mitchell', 'Perez', 'Roberts', 'Turner', 'Phillips', 'Campbell', 'Parker',
  'Patel', 'Sharma', 'Kim', 'Chen', 'Murphy',
];

const CITIES = ['Boston', 'Cambridge', 'Worcester', 'Springfield', 'Providence', 'Hartford'];
const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

function createSeededDatabase(): HealthcareDB {
  const rng = makeRng(202612);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
  const weighted = <T,>(items: T[], weights: number[]): T => {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  const departments: DepartmentRec[] = DEPT_META.map((d, idx) => ({
    id: idx + 1,
    code: d.code,
    name: d.name,
    head_doctor: d.head_doctor,
    bed_capacity: d.bed_capacity,
    target_monthly_revenue: d.target_monthly_revenue,
  }));

  const doctors: DoctorRec[] = [];
  let docId = 1;
  const tiers: Array<[string, number, number]> = [
    ['Senior Attending', 14, 240],
    ['Specialist Consultant', 9, 190],
    ['Clinical Fellow', 5, 145],
  ];
  for (const d of DEPT_META) {
    tiers.forEach(([role, exp, fee], idx) => {
      doctors.push({
        id: docId,
        doctor_code: `DOC-${String(docId).padStart(3, '0')}`,
        full_name: idx === 0 ? d.head_doctor : `Dr. ${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
        department: d.name,
        specialization: `${d.name} (${role})`,
        experience_years: exp + randInt(0, 4),
        consultation_fee: fee,
        status: 'Active',
      });
      docId++;
    });
  }

  const patients: PatientRec[] = [];
  for (let i = 1; i <= 360; i++) {
    const bucket = weighted(['peds', 'young', 'middle', 'senior', 'elderly'], [0.14, 0.22, 0.24, 0.23, 0.17]);
    const age =
      bucket === 'peds'
        ? randInt(1, 17)
        : bucket === 'young'
        ? randInt(18, 34)
        : bucket === 'middle'
        ? randInt(35, 49)
        : bucket === 'senior'
        ? randInt(50, 64)
        : randInt(65, 92);
    patients.push({
      id: i,
      patient_code: `PAT-${1000 + i}`,
      full_name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      age,
      gender: weighted(['Female', 'Male', 'Other'] as const, [0.51, 0.47, 0.02]),
      blood_group: pick(BLOOD_GROUPS),
      phone: `+1 (${randInt(201, 978)}) ${randInt(200, 999)}-${randInt(1000, 9999)}`,
      city: pick(CITIES),
    });
  }

  const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
  const randomDayInMonth = (mIdx: number): Date => {
    const maxDay =
      mIdx === 11 ? 16 : [0, 2, 4, 6, 7, 9].includes(mIdx) ? 31 : mIdx === 1 ? 28 : 30;
    return new Date(Date.UTC(2026, mIdx, randInt(1, maxDay)));
  };

  const deptNames = DEPT_META.map((d) => d.name);
  const metaMap = Object.fromEntries(DEPT_META.map((d) => [d.name, d]));
  const refToday = new Date(Date.UTC(2026, 11, 16));

  const appointments: AppointmentRec[] = [];
  const billing: BillingRec[] = [];
  let aptId = 1;
  let billId = 1;

  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const count = 68 + Math.floor(mIdx * 2.3) + ([0, 10, 11].includes(mIdx) ? 8 : 0);
    for (let k = 0; k < count; k++) {
      const p = pick(patients);
      let dName: string;
      if (p.age < 18 && rng() < 0.72) {
        dName = 'Pediatrics';
      } else {
        const w = mIdx >= 6 ? [0.26, 0.14, 0.16, 0.08, 0.17, 0.19] : [0.22, 0.14, 0.17, 0.09, 0.21, 0.17];
        dName = weighted(deptNames, w);
      }
      const deptDocs = doctors.filter((d) => d.department === dName);
      const doc = pick(deptDocs);
      const aptDate = randomDayInMonth(mIdx);
      const cancelProb = mIdx >= 9 && (dName === 'Neurology' || dName === 'Orthopedics') ? 0.23 : 0.11;
      let status: AppointmentRec['status'];
      if (aptDate.getTime() > refToday.getTime() - 3 * 86400000 && rng() < 0.45) {
        status = 'Scheduled';
      } else {
        const r = rng();
        if (r < 0.76 - cancelProb) status = 'Completed';
        else if (r < 0.76) status = 'Cancelled';
        else if (r < 0.88) status = 'No-Show';
        else status = 'Scheduled';
      }
      appointments.push({
        id: aptId,
        appointment_code: `APT-${20260000 + aptId}`,
        patient_id: p.id,
        doctor_id: doc.id,
        department: dName,
        appointment_date: fmtDate(aptDate),
        status,
        visit_type: dName === 'Emergency' ? 'Emergency' : weighted(['Outpatient', 'Follow-Up', 'Telehealth'], [0.52, 0.34, 0.14]),
        reason: pick(metaMap[dName].reasons),
      });
      aptId++;

      if (status === 'Completed' && rng() < 0.55) {
        const amt = Math.round(doc.consultation_fee * (1.1 + rng() * 1.3) * 100) / 100;
        const ins = Math.round(amt * (0.45 + rng() * 0.35) * 100) / 100;
        billing.push({
          id: billId,
          invoice_code: `INV-${20260000 + billId}`,
          patient_id: p.id,
          admission_id: null,
          department: dName,
          billing_amount: amt,
          insurance_covered: ins,
          payment_status: weighted(['Paid', 'Insurance Claim', 'Pending'] as const, [0.68, 0.22, 0.1]),
          billing_date: fmtDate(aptDate),
        });
        billId++;
      }
    }
  }

  const admissions: AdmissionRec[] = [];
  let admId = 1;
  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const count = 29 + Math.floor(mIdx * 1.4) + ([0, 10, 11].includes(mIdx) ? 4 : 0);
    for (let k = 0; k < count; k++) {
      const p = pick(patients);
      let dName: string;
      if (p.age < 18 && rng() < 0.78) {
        dName = 'Pediatrics';
      } else {
        const w = mIdx >= 7 ? [0.28, 0.13, 0.15, 0.07, 0.15, 0.22] : [0.23, 0.14, 0.17, 0.08, 0.18, 0.2];
        dName = weighted(deptNames, w);
      }
      const meta = metaMap[dName];
      const deptDocs = doctors.filter((d) => d.department === dName);
      const doc = pick(deptDocs);
      const admDate = randomDayInMonth(mIdx);
      const los = Math.max(1, Math.round(meta.avgLos + (rng() - 0.5) * 3.6));
      const potDis = new Date(admDate.getTime() + los * 86400000);
      let status: AdmissionRec['status'];
      let dischargeDate: string | null = null;
      if (potDis.getTime() <= refToday.getTime()) {
        status = 'Discharged';
        dischargeDate = fmtDate(potDis);
      } else {
        status = (dName === 'Emergency' || dName === 'Cardiology') && rng() < 0.28 ? 'Critical' : 'Admitted';
      }

      admissions.push({
        id: admId,
        admission_code: `ADM-${20260000 + admId}`,
        patient_id: p.id,
        doctor_id: doc.id,
        department: dName,
        admission_date: fmtDate(admDate),
        discharge_date: dischargeDate,
        status,
        diagnosis: pick(meta.diagnoses),
        ward_bed: `${meta.code}-${randInt(101, 420)}`,
      });

      const [low, high] = meta.baseBill;
      const losFactor = 1 + (los - 3) * 0.12;
      const amt = Math.round(Math.max(low * 0.75, (low + rng() * (high - low)) * losFactor) * 100) / 100;
      const ins = Math.round(amt * (0.5 + rng() * 0.35) * 100) / 100;
      billing.push({
        id: billId,
        invoice_code: `INV-${20260000 + billId}`,
        patient_id: p.id,
        admission_id: admId,
        department: dName,
        billing_amount: amt,
        insurance_covered: ins,
        payment_status:
          status === 'Discharged' && rng() < 0.7
            ? 'Paid'
            : weighted(['Insurance Claim', 'Partial', 'Pending', 'Paid'] as const, [0.42, 0.2, 0.18, 0.2]),
        billing_date: dischargeDate || fmtDate(admDate),
      });
      admId++;
      billId++;
    }
  }

  const users: AdminUserRec[] = [
    {
      username: 'admin',
      full_name: 'Dr. Claire Bennett',
      role: 'Chief Medical Information Officer',
      password_hash: hashPassword('MedPulse@2026'),
      is_active: true,
    },
    {
      username: 'analyst',
      full_name: 'Jordan Hayes',
      role: 'Senior Healthcare Data Analyst',
      password_hash: hashPassword('Analyst@2026'),
      is_active: true,
    },
  ];

  return { departments, doctors, patients, appointments, admissions, billing, users };
}

let memoryCache: HealthcareDB | null = null;
const BLOB_KEY = 'healthcare_db_v1';

export async function loadDB(): Promise<HealthcareDB> {
  if (memoryCache) return memoryCache;
  try {
    const store = getStore('medpulse-data');
    const existing = (await store.get(BLOB_KEY, { type: 'json' })) as HealthcareDB | null;
    if (existing && existing.patients && existing.doctors) {
      memoryCache = existing;
      return memoryCache;
    }
    const seeded = createSeededDatabase();
    await store.setJSON(BLOB_KEY, seeded);
    memoryCache = seeded;
    return memoryCache;
  } catch {
    if (!memoryCache) memoryCache = createSeededDatabase();
    return memoryCache;
  }
}

export async function saveDB(db: HealthcareDB): Promise<void> {
  memoryCache = db;
  try {
    const store = getStore('medpulse-data');
    await store.setJSON(BLOB_KEY, db);
  } catch {
    // memoryCache stays updated even in local environments without blobs
  }
}
