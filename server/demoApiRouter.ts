import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEEDS_DIR =
  [path.resolve(process.cwd(), 'server', 'demoSeeds'), path.resolve(__dirname, 'demoSeeds')].find((d) =>
    fs.existsSync(d)
  ) || path.resolve(process.cwd(), 'server', 'demoSeeds');
const seedCache = new Map<string, any>();

// Ephemeral per-session demo state: key = `${slug}:${sessionId}`
const sessionStates = new Map<string, any>();
const MAX_SESSIONS = 250;

function loadSeed(slug: string): any {
  if (seedCache.has(slug)) return seedCache.get(slug);
  const fp = path.join(SEEDS_DIR, `${slug}.json`);
  if (!fs.existsSync(fp)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
    seedCache.set(slug, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function getSessionId(req: Request): string {
  const hdr = req.headers['x-demo-session'];
  if (typeof hdr === 'string' && hdr.trim()) {
    return hdr.trim().slice(0, 64);
  }
  return 'default';
}

function getSessionState(slug: string, sid: string): any {
  const key = `${slug}:${sid}`;
  if (sessionStates.has(key)) {
    return sessionStates.get(key);
  }
  if (sessionStates.size >= MAX_SESSIONS) {
    const firstKey = sessionStates.keys().next().value;
    if (firstKey) sessionStates.delete(firstKey);
  }
  const base = loadSeed(slug);
  const cloned = base ? structuredClone(base) : {};

  // Ensure CBT defaults exist for papa/storage/testbank
  if (slug === 'papa' || slug === 'storage' || slug === 'testbank') {
    cloned.attempts = cloned.attempts || [];
    cloned.bookmarks = cloned.bookmarks || [];
    cloned.reports = cloned.reports || [];
    cloned.examSession = cloned.examSession || null;
    cloned.batches = cloned.batches || [
      {
        id: 'batch-jee-alpha',
        name: 'JEE 2026 Alpha Batch',
        description: 'Senior JEE Main & Advanced Preparation Cohort',
        examCategory: 'JEE_MAIN',
        courseId: 'course_jee',
        courseType: 'JEE',
        className: 'Class 12',
        teacherId: 'usr-teacher-hcverma',
        teacherName: 'Prof. H.C. Verma',
        status: 'ACTIVE',
        assignedTestIds: (cloned.tests || []).slice(0, 4).map((t: any) => t.id),
        studentIds: ['usr-stu-jee1'],
        createdAt: '2026-01-10T09:00:00Z',
      },
      {
        id: 'batch-neet-omega',
        name: 'NEET UG 2026 Target Batch',
        description: 'Full Syllabus Medical Entrance Testing Batch',
        examCategory: 'NEET',
        courseId: 'course_neet',
        courseType: 'NEET',
        className: 'Class 12',
        teacherId: 'usr-teacher-hcverma',
        teacherName: 'Prof. H.C. Verma',
        status: 'ACTIVE',
        assignedTestIds: (cloned.tests || []).filter((t: any) => t.examType === 'NEET').slice(0, 4).map((t: any) => t.id),
        studentIds: ['usr-stu-neet1'],
        createdAt: '2026-01-12T09:00:00Z',
      },
    ];
    cloned.courses = cloned.courses || [
      { id: 'course_jee', name: 'JEE Main Track', type: 'JEE', description: 'Physics, Chemistry & Mathematics CBT', active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'course_jee_adv', name: 'JEE Advanced Track', type: 'JEE_ADVANCED', description: 'Paper 1 & Paper 2 Multi-format CBT', active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'course_neet', name: 'NEET UG Medical Track', type: 'NEET', description: '180-Question NCERT Biology, Chemistry & Physics', active: true, createdAt: '2026-01-01T00:00:00Z' },
    ];
    cloned.announcements = cloned.announcements || [
      {
        id: 'ann-1',
        title: 'Demo Mode: All-India Mock Series Open',
        content: 'Explore live CBT simulations, palette status flags, and instant analytics in isolated demo mode.',
        courseId: 'ALL',
        courseType: 'ALL',
        authorId: 'usr-admin-1',
        authorName: 'NTA Pulse Administration',
        authorRole: 'ADMIN',
        targetAudience: 'ALL',
        priority: 'IMPORTANT',
        createdAt: new Date().toISOString(),
      },
    ];
    cloned.studyMaterials = cloned.studyMaterials || [
      {
        id: 'mat-1',
        courseId: 'course_jee',
        courseType: 'JEE',
        subject: 'Physics',
        chapter: 'Electrostatics & Capacitance',
        title: 'Gauss Law & Capacitor Formula Summary',
        materialType: 'FORMULA_SHEET',
        description: 'Concise JEE Main revision checklist for Electrostatics.',
        contentBody: 'Electric flux Φ = ∮ E · dA = q_enclosed / ε₀. Energy stored in capacitor U = ½CV².',
        createdBy: 'usr-teacher-hcverma',
        authorName: 'Prof. H.C. Verma',
        createdAt: '2026-02-01T10:00:00Z',
      },
    ];
    cloned.testAssignments = cloned.testAssignments || [];
    cloned.enrollments = cloned.enrollments || [];
    cloned.recoveryRequests = cloned.recoveryRequests || [];
    cloned.auditLogs = cloned.auditLogs || [];
    cloned.studentIdConfig = {
      jeeMainPrefix: 'JEE26-',
      jeeAdvancedPrefix: 'JAD26-',
      neetPrefix: 'NEET26-',
      nextJeeMainSeq: 10004,
      nextJeeAdvancedSeq: 10001,
      nextNeetSeq: 10002,
      mode: 'SEQUENTIAL',
    };
    cloned.users = cloned.users || buildNtaPulseUsers();
    cloned.sessions = cloned.sessions || {};
  }

  if (slug === 'vikas-valley-school' || slug === 'ips') {
    cloned.enquiries = cloned.enquiries || [];
    cloned.erpUsers = cloned.erpUsers || buildSchoolErpUsers(slug);
    cloned.erpSessions = cloned.erpSessions || {};
  }

  if (slug === 'sunand-hospital' || slug === 'hospital') {
    cloned.sessions = cloned.sessions || {};
  }

  sessionStates.set(key, cloned);
  return cloned;
}

function buildNtaPulseUsers() {
  const now = new Date().toISOString();
  return [
    {
      id: 'usr-admin-1',
      email: 'admin@ntapulse.edu.in',
      username: 'admin',
      fullName: 'Dr. Arvind Mehta (Admin)',
      role: 'ADMIN',
      examCategory: 'JEE_MAIN',
      courseId: 'course_jee',
      courseType: 'JEE',
      enrollmentStatus: 'ACTIVE',
      assignedCourses: ['JEE', 'JEE_ADVANCED', 'NEET'],
      targetYear: 2026,
      subjectAccess: ['Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology'],
      testAccess: [],
      teacherPermissions: {
        canCreateTests: true,
        canCreateQuestions: true,
        canUploadQuestions: true,
        canEditQuestions: true,
        canManageBatches: true,
        canResetStudentPasswords: true,
        canViewAllStudents: true,
        assignedCourses: ['JEE', 'JEE_ADVANCED', 'NEET'],
      },
      status: 'ACTIVE',
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-teacher-hcverma',
      email: 'hcverma@ntapulse.edu.in',
      username: 'hcverma',
      fullName: 'Prof. H.C. Verma',
      role: 'TEACHER',
      examCategory: 'JEE_MAIN',
      courseId: 'course_jee',
      courseType: 'JEE',
      enrollmentStatus: 'ACTIVE',
      assignedCourses: ['JEE', 'JEE_ADVANCED', 'NEET'],
      targetYear: 2026,
      subjectAccess: ['Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology'],
      testAccess: [],
      teacherPermissions: {
        canCreateTests: true,
        canCreateQuestions: true,
        canUploadQuestions: true,
        canEditQuestions: true,
        canManageBatches: true,
        canResetStudentPasswords: true,
        canViewAllStudents: true,
        assignedCourses: ['JEE', 'JEE_ADVANCED', 'NEET'],
      },
      status: 'ACTIVE',
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-stu-jee1',
      studentId: 'JEE26-10001',
      email: 'rahul.verma@student.demo',
      fullName: 'Rahul Verma',
      role: 'STUDENT',
      teacherId: 'usr-teacher-hcverma',
      teacherName: 'Prof. H.C. Verma',
      batchId: 'batch-jee-alpha',
      batchName: 'JEE 2026 Alpha Batch',
      className: 'Class 12',
      examCategory: 'JEE_MAIN',
      courseId: 'course_jee',
      courseType: 'JEE',
      enrollmentStatus: 'ACTIVE',
      assignedCourses: ['JEE', 'JEE_ADVANCED'],
      targetYear: 2026,
      subjectAccess: ['Physics', 'Chemistry', 'Mathematics'],
      testAccess: [],
      teacherPermissions: {
        canCreateTests: false,
        canCreateQuestions: false,
        canManageBatches: false,
        canResetStudentPasswords: false,
        canViewAllStudents: false,
      },
      status: 'ACTIVE',
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-stu-neet1',
      studentId: 'NEET26-10001',
      email: 'priya.sharma@student.demo',
      fullName: 'Priya Sharma',
      role: 'STUDENT',
      teacherId: 'usr-teacher-hcverma',
      teacherName: 'Prof. H.C. Verma',
      batchId: 'batch-neet-omega',
      batchName: 'NEET UG 2026 Target Batch',
      className: 'Class 12',
      examCategory: 'NEET',
      courseId: 'course_neet',
      courseType: 'NEET',
      enrollmentStatus: 'ACTIVE',
      assignedCourses: ['NEET'],
      targetYear: 2026,
      subjectAccess: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
      testAccess: [],
      teacherPermissions: {
        canCreateTests: false,
        canCreateQuestions: false,
        canManageBatches: false,
        canResetStudentPasswords: false,
        canViewAllStudents: false,
      },
      status: 'ACTIVE',
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function buildSchoolErpUsers(slug: string) {
  const school = slug === 'ips' ? 'Inder Singh Public School' : 'Vikas Valley Public School';
  return [
    { id: 1, username: 'admin', fullName: `${school} Admin`, role: 'admin', email: 'admin@school.demo', classLabel: 'Administration' },
    { id: 2, username: 'teacher', fullName: 'Meenakshi Iyer (Senior Faculty)', role: 'teacher', email: 'teacher@school.demo', classLabel: 'Class VIII-A' },
    { id: 3, username: 'student', fullName: 'Aarav Nair (STU-2026-041)', role: 'student', email: 'student@school.demo', classLabel: 'Class VIII-A' },
    { id: 4, username: 'parent', fullName: 'Rajesh Nair (Parent)', role: 'parent', email: 'parent@school.demo', classLabel: 'Guardian of Aarav Nair' },
  ];
}

export function createDemoApiRouter() {
  const router = express.Router();

  // Reset isolated session data
  router.post('/:slug/reset', (req: Request, res: Response) => {
    const { slug } = req.params;
    const sid = getSessionId(req);
    sessionStates.delete(`${slug}:${sid}`);
    res.json({ reset: true, slug, demoMode: true });
  });

  // Catch-all isolated demo API dispatcher for /demo-api/:slug/api/*
  router.all('/:slug/api/*', (req: Request, res: Response) => {
    const slug = req.params.slug;
    const sid = getSessionId(req);
    const subPath = '/' + (req.params[0] || '');
    const method = req.method.toUpperCase();
    const state = getSessionState(slug, sid);

    if (subPath === '/health') {
      return res.json({ ok: true, status: 'ok', demoMode: true, slug, time: new Date().toISOString() });
    }

    // --------------------------------------------------------
    // 1. HOSPITAL SYSTEMS (sunand-hospital & hospital)
    // --------------------------------------------------------
    if (slug === 'sunand-hospital' || slug === 'hospital') {
      const isLive = (item: any) => item && item.published !== false && item.contentStatus !== 'draft' && item.contentStatus !== 'archived';
      if (method === 'GET' && subPath === '/public/bootstrap') {
        return res.json({
          settings: state.settings || {},
          departments: (state.departments || []).filter(isLive),
          treatments: (state.treatments || []).filter(isLive),
          doctors: (state.doctors || []).filter(isLive),
          facilities: (state.facilities || []).filter(isLive),
          healthPackages: (state.healthPackages || []).filter(isLive),
          articles: (state.articles || []).filter(isLive),
          gallery: (state.gallery || []).filter(isLive),
          testimonials: (state.testimonials || []).filter(isLive),
          newsEvents: (state.newsEvents || []).filter(isLive),
          careerOpenings: (state.careerOpenings || []).filter(isLive),
          contentPages: (state.contentPages || []).filter(isLive),
        });
      }
      if (method === 'GET' && subPath === '/public/slots') {
        const times = ['09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '16:30', '17:00', '17:30', '18:00'];
        return res.json({
          availabilityStatus: 'Available',
          slots: times.map((t, idx) => ({ time: t, available: idx !== 2 })),
        });
      }
      if (method === 'POST' && subPath === '/public/appointments') {
        const body = req.body || {};
        const ref = `${slug === 'sunand-hospital' ? 'SH' : 'SLH'}-${crypto.randomInt(10000, 99999)}`;
        const appt = {
          id: `apt-${Date.now()}`,
          referenceCode: ref,
          patientName: String(body.patientName || 'Demo Patient'),
          phone: String(body.phone || '9811000000'),
          email: String(body.email || ''),
          departmentId: body.departmentId || state.departments?.[0]?.id || 'dept-1',
          doctorId: body.doctorId || state.doctors?.[0]?.id || 'doc-1',
          appointmentDate: body.appointmentDate || new Date().toISOString().slice(0, 10),
          appointmentTime: body.appointmentTime || '10:30',
          status: 'Pending',
          notes: String(body.notes || ''),
          createdAt: new Date().toISOString(),
        };
        state.appointments = [appt, ...(state.appointments || [])];
        return res.status(201).json({ appointment: appt, referenceCode: ref, message: 'Demo appointment booked in sandbox memory.' });
      }
      if (method === 'GET' && subPath === '/public/appointments/lookup') {
        const ref = String(req.query.referenceCode || '').trim().toLowerCase();
        const phone = String(req.query.phone || '').trim();
        const matches = (state.appointments || []).filter(
          (a: any) => (!ref || String(a.referenceCode || '').toLowerCase().includes(ref)) && (!phone || String(a.phone || '').includes(phone))
        );
        return res.json({ appointments: matches });
      }
      if (method === 'POST' && subPath === '/public/enquiries') {
        const enq = { id: `enq-${Date.now()}`, ...req.body, status: 'new', createdAt: new Date().toISOString() };
        state.enquiries = [enq, ...(state.enquiries || [])];
        return res.status(201).json({ enquiry: enq, success: true });
      }
      if (method === 'GET' && subPath === '/auth/status') {
        return res.json({ needsClaim: false, hasAdmin: true, demoMode: true });
      }
      if (method === 'POST' && (subPath === '/auth/demo-login' || subPath === '/auth/login')) {
        const role = String(req.body?.role || 'patient');
        const matched =
          (state.users || []).find((u: any) => u.role === role) ||
          (state.users || [])[0] ||
          { id: `demo-${role}`, role, fullName: `Demo ${role}`, email: `${role}@hospital.demo`, active: true };
        const token = `demo-tok-${crypto.randomBytes(8).toString('hex')}`;
        state.sessions[token] = matched;
        return res.json({ token, user: matched });
      }
      if (method === 'GET' && subPath === '/auth/me') {
        const tok = String(req.headers.authorization || '').replace('Bearer ', '').trim();
        const user = state.sessions[tok] || (state.users || [])[0];
        if (!user) return res.status(401).json({ error: 'Demo session expired.' });
        return res.json({ user });
      }
      if (subPath.startsWith('/portal/') || subPath.startsWith('/admin/')) {
        if (method === 'GET' && (subPath.endsWith('/bootstrap') || subPath.endsWith('/dashboard') || subPath.endsWith('/overview'))) {
          return res.json({
            appointments: state.appointments || [],
            enquiries: state.enquiries || [],
            departments: state.departments || [],
            doctors: state.doctors || [],
            treatments: state.treatments || [],
            facilities: state.facilities || [],
            healthPackages: state.healthPackages || [],
            articles: state.articles || [],
            gallery: state.gallery || [],
            testimonials: state.testimonials || [],
            newsEvents: state.newsEvents || [],
            careerOpenings: state.careerOpenings || [],
            jobApplications: state.jobApplications || [],
            users: state.users || [],
            notifications: state.notifications || [],
            auditLogs: state.auditLogs || [],
            schedules: state.schedules || [],
            settings: state.settings || {},
          });
        }
        return res.json({
          success: true,
          appointments: state.appointments || [],
          enquiries: state.enquiries || [],
          notifications: state.notifications || [],
        });
      }
    }

    // --------------------------------------------------------
    // 2. EYE-WEAR (Maggo Optics)
    // --------------------------------------------------------
    if (slug === 'eye-wear') {
      if (method === 'GET' && subPath === '/bootstrap') {
        return res.json({
          collections: state.collections || [],
          categories: state.categories || [],
          brands: state.brands || [],
          products: state.products || [],
          galleryImages: state.galleryImages || [],
          testimonials: state.testimonials || [],
          settings: state.settings || {},
        });
      }
      if (method === 'POST' && subPath === '/enquiries') {
        const enq = { id: `enq-${Date.now()}`, ...req.body, status: 'Pending', createdAt: new Date().toISOString() };
        state.enquiries = [enq, ...(state.enquiries || [])];
        return res.status(201).json({ success: true, enquiry: enq });
      }
      if (method === 'POST' && subPath === '/appointments') {
        const apt = { id: `apt-${Date.now()}`, ...req.body, status: 'Pending', createdAt: new Date().toISOString() };
        state.appointmentRequests = [apt, ...(state.appointmentRequests || [])];
        return res.status(201).json({ success: true, appointment: apt });
      }
      if (subPath === '/admin/auth/status') {
        return res.json({ configured: true, needsSetup: false, demoMode: true });
      }
      if (subPath === '/admin/login' && method === 'POST') {
        return res.json({ token: 'demo-maggo-admin-token', user: { email: 'demo@maggooptics.demo' } });
      }
      if (subPath === '/admin/overview' && method === 'GET') {
        return res.json(state);
      }
      return res.json({ success: true, ...state });
    }

    // --------------------------------------------------------
    // 3. ST-SCHOOL & ST-SC
    // --------------------------------------------------------
    if (slug === 'st-school' || slug === 'st-sc') {
      if (method === 'GET' && subPath === '/public/bootstrap') {
        return res.json(state);
      }
      if (method === 'POST' && (subPath === '/public/enquiries' || subPath === '/public/contacts')) {
        const item = { id: `item-${Date.now()}`, ...req.body, status: 'new', createdAt: new Date().toISOString() };
        if (subPath.includes('enquiries')) state.enquiries = [item, ...(state.enquiries || [])];
        else state.contactMessages = [item, ...(state.contactMessages || [])];
        return res.status(201).json({ success: true, record: item });
      }
      if (subPath.includes('/admin/status') || subPath.includes('/auth/status')) {
        return res.json({ configured: true, demoMode: true });
      }
      if (method === 'POST' && subPath.includes('/login')) {
        return res.json({ token: 'demo-sbps-token', user: { username: 'admin', role: 'admin', fullName: 'School Demo Admin' } });
      }
      return res.json({ success: true, ...state });
    }

    // --------------------------------------------------------
    // 4. VIKAS VALLEY SCHOOL & IPS
    // --------------------------------------------------------
    if (slug === 'vikas-valley-school' || slug === 'ips') {
      if (method === 'GET' && subPath === '/site-config') {
        return res.json(state);
      }
      if (method === 'POST' && (subPath === '/enquiries/admission' || subPath === '/enquiries/contact' || subPath === '/careers/apply')) {
        const rec = {
          id: `ref-${crypto.randomInt(1000, 9999)}`,
          type: subPath.includes('admission') ? 'admission' : 'contact',
          createdAt: new Date().toISOString(),
          ...req.body,
        };
        state.enquiries = [rec, ...(state.enquiries || [])];
        return res.status(201).json({ success: true, referenceId: rec.id, enquiry: rec });
      }
      if (method === 'GET' && subPath === '/enquiries/admission-status') {
        return res.json({ found: true, status: 'Under Review (Demo Sandbox)', enquiries: state.enquiries || [] });
      }
      if (subPath === '/erp/auth/status' || subPath === '/admin/status') {
        return res.json({ configured: true, adminExists: true, demoMode: true });
      }
      if (method === 'POST' && (subPath === '/erp/auth/login' || subPath === '/admin/login')) {
        const username = String(req.body?.username || req.body?.identifier || 'admin').toLowerCase();
        const user =
          (state.erpUsers || []).find((u: any) => u.username === username || u.role === username) ||
          (state.erpUsers || [])[0];
        const token = `demo-erp-${crypto.randomBytes(6).toString('hex')}`;
        state.erpSessions[token] = user;
        return res.json({ token, user });
      }
      if (method === 'GET' && subPath === '/erp/auth/me') {
        const tok = String(req.headers.authorization || '').replace('Bearer ', '').trim();
        const user = state.erpSessions?.[tok] || (state.erpUsers || [])[0];
        return res.json({ user });
      }
      if (method === 'GET' && subPath === '/admin/enquiries') {
        return res.json({ enquiries: state.enquiries || [] });
      }
      if (subPath.startsWith('/erp/')) {
        return res.json({
          success: true,
          users: state.erpUsers || [],
          notices: state.notices || [],
          notifications: [],
          classes: [{ id: 1, name: 'Class VIII-A' }, { id: 2, name: 'Class X-B' }],
          subjects: [{ id: 1, name: 'Mathematics' }, { id: 2, name: 'Science' }],
          students: [{ id: 3, fullName: 'Aarav Nair', username: 'student', className: 'Class VIII-A', rollNo: '14' }],
          attendance: [],
          homework: [],
          exams: [],
          fees: [],
          timetable: [],
        });
      }
    }

    // --------------------------------------------------------
    // 5. NURSING HOME
    // --------------------------------------------------------
    if (slug === 'nursing-home') {
      if (method === 'GET' && subPath === '/public/bootstrap') {
        return res.json({
          doctors: state.doctors || [],
          departments: state.departments || [],
          hospitalInfo: state.hospitalInfo || {},
          gallery: state.gallery || [],
        });
      }
      if (method === 'POST' && subPath === '/appointments') {
        const ref = `SNH-${crypto.randomInt(10000, 99999)}`;
        const apt = { id: `apt-${Date.now()}`, reference_code: ref, ...req.body, status: 'Pending Confirmation', created_at: new Date().toISOString() };
        state.appointments = [apt, ...(state.appointments || [])];
        return res.status(201).json({ success: true, referenceCode: ref, appointment: apt });
      }
      if (method === 'POST' && subPath === '/contact') {
        const msg = { id: `msg-${Date.now()}`, ...req.body, status: 'Unread', created_at: new Date().toISOString() };
        state.contactMessages = [msg, ...(state.contactMessages || [])];
        return res.status(201).json({ success: true, messageRecord: msg });
      }
      if (subPath === '/admin/auth-status') return res.json({ configured: true, demoMode: true });
      if (subPath === '/admin/login' && method === 'POST') return res.json({ token: 'demo-snh-token' });
      if (subPath === '/admin/dashboard') return res.json(state);
    }

    // --------------------------------------------------------
    // 6. CBT PLATFORMS (papa, storage, testbank)
    // --------------------------------------------------------
    if (slug === 'papa' || slug === 'storage' || slug === 'testbank') {
      if (method === 'POST' && subPath === '/auth/login') {
        const { role, identifier } = req.body || {};
        const identLower = String(identifier || '').trim().toLowerCase();
        const users = state.users || [];
        const matched =
          users.find(
            (u: any) =>
              (u.studentId && u.studentId.toLowerCase() === identLower) ||
              (u.email && u.email.toLowerCase() === identLower) ||
              (u.username && u.username.toLowerCase() === identLower)
          ) ||
          users.find((u: any) => u.role === role) ||
          users[2];
        const token = `demo-nta-${crypto.randomBytes(8).toString('hex')}`;
        state.sessions[token] = matched;
        return res.json({ token, profile: matched });
      }
      if (method === 'GET' && subPath === '/auth/session') {
        const tok = String(req.headers.authorization || '').replace('Bearer ', '').trim();
        const profile = state.sessions[tok] || state.users?.[2];
        if (!profile) return res.status(401).json({ valid: false });
        return res.json({ valid: true, profile });
      }
      if (method === 'POST' && subPath === '/auth/logout') {
        return res.json({ success: true });
      }
      if (method === 'GET' && subPath === '/tests') {
        return res.json({ tests: state.tests || [] });
      }
      if (method === 'GET' && subPath.startsWith('/tests/')) {
        const id = subPath.split('/')[2];
        const test = (state.tests || []).find((t: any) => t.id === id) || (state.tests || [])[0];
        return res.json({ test });
      }
      if (method === 'GET' && subPath === '/questions') {
        const allQ = (state.tests || []).flatMap((t: any) => t.questions || []);
        return res.json({ questions: allQ.slice(0, 60), total: allQ.length });
      }
      if (method === 'GET' && subPath === '/attempts') {
        return res.json({ attempts: state.attempts || [] });
      }
      if (method === 'POST' && (subPath === '/attempts' || subPath === '/evaluate')) {
        const body = req.body || {};
        const testId = body.testId;
        const test = (state.tests || []).find((t: any) => t.id === testId) || (state.tests || [])[0];
        const answers = body.answers || {};
        const questions = test?.questions || [];
        let correct = 0;
        let incorrect = 0;
        let unattempted = 0;
        for (const q of questions) {
          const given = answers[q.id];
          if (given === undefined || given === null || given === '') {
            unattempted++;
          } else if (String(given).trim() === String(q.correctAnswer).trim()) {
            correct++;
          } else {
            incorrect++;
          }
        }
        const totalScore = correct * 4 - incorrect * 1;
        const maxMarks = (test?.totalMarks) || questions.length * 4;
        const attempted = correct + incorrect;
        const attempt = {
          id: `att-${Date.now()}`,
          userId: 'usr-stu-jee1',
          testId: test?.id || 'demo-test',
          testTitle: test?.title || 'Demo Mock Test',
          examType: test?.examType || 'JEE_MAIN',
          submittedAt: new Date().toISOString(),
          totalScore,
          maxMarks,
          accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
          correctCount: correct,
          incorrectCount: incorrect,
          unattemptedCount: unattempted,
          timeTakenSeconds: Number(body.timeTakenSeconds) || 900,
          answers,
          subjectBreakdown: [],
        };
        state.attempts = [attempt, ...(state.attempts || [])];
        return res.status(201).json({ attempt, result: attempt });
      }
      if (method === 'GET' && subPath === '/auth/batches') return res.json({ batches: state.batches || [] });
      if (method === 'GET' && subPath === '/auth/announcements') return res.json({ announcements: state.announcements || [] });
      if (method === 'GET' && subPath === '/auth/test-assignments') return res.json({ assignments: state.testAssignments || [] });
      if (method === 'GET' && subPath === '/courses') return res.json({ courses: state.courses || [] });
      if (method === 'GET' && subPath === '/enrollments') return res.json({ enrollments: state.enrollments || [] });
      if (method === 'GET' && subPath === '/study-materials') return res.json({ materials: state.studyMaterials || [] });
      if (method === 'GET' && subPath === '/bookmarks') return res.json({ bookmarks: state.bookmarks || [] });
      if (method === 'GET' && subPath === '/reports') return res.json({ reports: state.reports || [] });
      if (method === 'GET' && subPath === '/exam-session') return res.json({ session: state.examSession || null });
      if (method === 'POST' && subPath === '/exam-session') {
        state.examSession = req.body;
        return res.json({ session: state.examSession });
      }
      if (method === 'DELETE' && subPath === '/exam-session') {
        state.examSession = null;
        return res.json({ cleared: true });
      }
      if (method === 'GET' && subPath === '/settings') return res.json({ settings: { demoMode: true } });
      if (method === 'GET' && subPath === '/blueprints') return res.json({ blueprints: [] });
      if (method === 'GET' && subPath === '/auth/users') return res.json({ users: state.users || [] });
      if (method === 'GET' && subPath === '/auth/recovery-requests') return res.json({ requests: state.recoveryRequests || [] });
      if (method === 'GET' && subPath === '/auth/student-id-config') return res.json({ config: state.studentIdConfig });
      if (method === 'GET' && subPath === '/auth/audit-logs') return res.json({ logs: state.auditLogs || [] });
    }

    // --------------------------------------------------------
    // 7. GENERAL DEMO FALLBACK (puffins, dhruv, rjha-website, etc.)
    // --------------------------------------------------------
    if (method === 'GET' && subPath.startsWith('/stats')) {
      return res.json({ visitorCount: 1284, demoMode: true });
    }
    if (method === 'POST') {
      return res.status(201).json({
        success: true,
        demoMode: true,
        id: `demo-${Date.now()}`,
        message: 'Submitted safely inside isolated Demo Mode (no production writes executed).',
      });
    }
    return res.json({ ok: true, demoMode: true });
  });

  return router;
}
