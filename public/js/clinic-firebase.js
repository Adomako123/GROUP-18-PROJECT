import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  where,
  limit,
  setDoc,
  writeBatch,
  increment,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

const BOOTSTRAP_ADMIN_EMAIL = 'adomakoserwaabonsu@gmail.com';
const TIME_ZONE = 'Africa/Accra';
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

let firebaseApp = null;
let auth = null;
let db = null;
let googleProvider = null;
let initPromise = null;

export function getLocalDateString(offsetDays = 0) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? '2026');
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '1');
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '1');
  const d = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return d.toISOString().slice(0, 10);
}

export function getLocalTimeString() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function formatReadableDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function getStatusDisplay(status) {
  const labels = {
    booked: 'Booked',
    checked_in: 'Checked in',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No-show',
  };
  return labels[status] || status;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function setFlash(tag, text) {
  try {
    const existing = JSON.parse(sessionStorage.getItem('campusClinicFlash') || '[]');
    existing.push({ tag, text });
    sessionStorage.setItem('campusClinicFlash', JSON.stringify(existing));
  } catch (e) {}
}

export function showInlineFlash(tag, text) {
  const container = document.getElementById('flash-container');
  if (!container) return;
  const cls =
    tag === 'success'
      ? 'alert-success'
      : tag === 'error'
        ? 'alert-danger'
        : 'alert-info';
  const div = document.createElement('div');
  div.className = `alert ${cls}`;
  div.textContent = text;
  container.appendChild(div);
}

export function renderStoredFlashes() {
  try {
    const raw = sessionStorage.getItem('campusClinicFlash');
    if (!raw) return;
    sessionStorage.removeItem('campusClinicFlash');
    const items = JSON.parse(raw);
    if (Array.isArray(items)) {
      for (const item of items) {
        showInlineFlash(item.tag, item.text);
      }
    }
  } catch (e) {}
}

export function handleFirestoreError(error, operationType, path) {
  const user = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo: (user?.providerData || []).map((p) => ({
        providerId: p.providerId,
        email: p.email,
      })),
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function initFirebase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const cfg = await fetch('/firebase-applet-config.json').then((r) => {
      if (!r.ok) throw new Error('Failed to load Firebase configuration');
      return r.json();
    });
    firebaseApp = getApps().length ? getApp() : initializeApp(cfg);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp, cfg.firestoreDatabaseId);
    googleProvider = new GoogleAuthProvider();
    await testConnection();
    return { app: firebaseApp, auth, db, googleProvider };
  })();
  return initPromise;
}

export async function checkIsAdmin(user) {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAP_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

async function syncUserProfile(user) {
  if (!user || !user.emailVerified) return;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Student')
    .trim()
    .slice(0, 80);
  const email = (user.email || '').trim().slice(0, 160);
  if (!displayName || !email) return;

  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const existingProfile = await getDoc(userRef);
    if (!existingProfile.exists()) {
      await setDoc(userRef, {
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  try {
    const existingPrivate = await getDoc(privateRef);
    if (!existingPrivate.exists() || existingPrivate.data()?.email !== email) {
      await setDoc(privateRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/private/info`);
  }
}

export function waitForAuth() {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

export async function requireAuthOrRedirect() {
  await initFirebase();
  const user = await waitForAuth();
  if (!user) {
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/accounts/login/?next=${nextUrl}`;
    return null;
  }
  return user;
}

export async function signInWithGoogle() {
  await initFirebase();
  const result = await signInWithPopup(auth, googleProvider);
  await syncUserProfile(result.user);
  return result.user;
}

export async function logOutUser() {
  await initFirebase();
  await signOut(auth);
  window.location.href = '/';
}

export async function setupNavbarAuth() {
  renderStoredFlashes();
  await initFirebase();
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      const authNav = document.getElementById('nav-auth-items');
      const staffNavItem = document.getElementById('nav-staff-item');
      const isAdmin = user ? await checkIsAdmin(user) : false;

      if (staffNavItem) {
        staffNavItem.classList.toggle('d-none', !isAdmin);
      }

      if (authNav) {
        if (user) {
          const label = escapeHtml(user.displayName || user.email || 'Student');
          authNav.innerHTML = `
            <li class="nav-item"><span class="nav-link">Hi, ${label}</span></li>
            <li class="nav-item">
              <button type="button" id="logoutBtn" class="btn btn-outline-light btn-sm mt-1 mt-lg-0">Log out</button>
            </li>
          `;
          document.getElementById('logoutBtn')?.addEventListener('click', () => {
            logOutUser();
          });
        } else {
          authNav.innerHTML = `
            <li class="nav-item"><a class="nav-link" href="/accounts/login/">Log in</a></li>
            <li class="nav-item"><a class="nav-link" href="/register/">Register</a></li>
          `;
        }
      }
      resolve({ user, isAdmin });
    });
  });
}

async function sendNotification(subject, message, recipientEmail) {
  try {
    const user = auth?.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    await fetch('/api/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subject,
        message,
        recipient: recipientEmail || user.email,
      }),
    });
  } catch (err) {
    console.warn('Notification call failed:', err);
  }
}

export async function seedDemoData() {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Must be signed in as admin.');

  const seedRef = doc(db, 'meta', 'seed');
  let seedSnap;
  try {
    seedSnap = await getDoc(seedRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'meta/seed');
  }
  if (seedSnap && seedSnap.exists()) {
    return { alreadySeeded: true, slotsCreated: 0 };
  }

  const demoServices = [
    {
      id: 'svc_general',
      name: 'General Consultation',
      durationMinutes: 15,
      description: 'See a nurse or doctor for general health concerns.',
    },
    {
      id: 'svc_lab',
      name: 'Laboratory Test',
      durationMinutes: 20,
      description: 'Blood tests and other lab sample collection.',
    },
    {
      id: 'svc_pharmacy',
      name: 'Pharmacy Pickup',
      durationMinutes: 10,
      description: 'Collect prescribed medication.',
    },
    {
      id: 'svc_firstaid',
      name: 'First Aid',
      durationMinutes: 15,
      description: 'Minor injuries and urgent care.',
    },
  ];

  // Commit services first so slots creation satisfies exists(/services/serviceId)
  const svcBatch = writeBatch(db);
  for (const svc of demoServices) {
    svcBatch.set(doc(db, 'services', svc.id), {
      name: svc.name,
      description: svc.description,
      durationMinutes: svc.durationMinutes,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await svcBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'services');
  }

  const slotBatch = writeBatch(db);
  const hours = ['09:00', '11:00', '13:00', '15:00'];
  let slotsCreated = 0;
  for (let offset = 0; offset < 5; offset++) {
    const date = getLocalDateString(offset);
    for (const svc of demoServices) {
      for (const startTime of hours) {
        const slotId = `${svc.id}_${date}_${startTime.replace(':', '')}`;
        slotBatch.set(doc(db, 'slots', slotId), {
          serviceId: svc.id,
          date,
          startTime,
          capacity: 5,
          takenCount: 0,
          createdAt: serverTimestamp(),
        });
        slotsCreated++;
      }
    }
  }
  slotBatch.set(seedRef, {
    seededBy: user.uid,
    seededAt: serverTimestamp(),
  });

  try {
    await slotBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'slots');
  }

  return { alreadySeeded: false, slotsCreated };
}

export async function loadServices() {
  await initFirebase();
  try {
    const snap = await getDocs(query(collection(db, 'services'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'services');
  }
}

export async function loadServiceAndSlots(serviceId) {
  await initFirebase();
  if (!ID_REGEX.test(serviceId)) {
    throw new Error('Invalid service ID.');
  }

  let serviceSnap;
  try {
    serviceSnap = await getDoc(doc(db, 'services', serviceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `services/${serviceId}`);
  }
  if (!serviceSnap || !serviceSnap.exists()) {
    return { service: null, slotsByDay: [] };
  }
  const service = { id: serviceSnap.id, ...serviceSnap.data() };

  const today = getLocalDateString(0);
  let slotsSnap;
  try {
    slotsSnap = await getDocs(
      query(
        collection(db, 'slots'),
        where('serviceId', '==', serviceId),
        limit(100)
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'slots');
  }

  const available = slotsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => s.date >= today && s.takenCount < s.capacity)
    .sort((a, b) =>
      a.date === b.date
        ? a.startTime.localeCompare(b.startTime)
        : a.date.localeCompare(b.date)
    );

  const grouped = new Map();
  for (const s of available) {
    const list = grouped.get(s.date) || [];
    list.push({
      ...s,
      placesLeft: Math.max(s.capacity - s.takenCount, 0),
    });
    grouped.set(s.date, list);
  }

  const slotsByDay = Array.from(grouped.entries()).map(([date, list]) => ({
    date,
    readableDate: formatReadableDate(date),
    list,
  }));

  return { service, slotsByDay };
}

export async function bookSlot(service, slotId) {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('You must sign in first.');
  if (!ID_REGEX.test(slotId)) throw new Error('Invalid slot selected.');

  const slotRef = doc(db, 'slots', slotId);
  let slotSnap;
  try {
    slotSnap = await getDoc(slotRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `slots/${slotId}`);
  }
  if (!slotSnap || !slotSnap.exists()) {
    throw new Error('Time slot not found.');
  }

  const slot = slotSnap.data();
  if (slot.takenCount >= slot.capacity) {
    throw new Error('Sorry, that slot just filled up. Pick another one.');
  }

  const apptRef = doc(collection(db, 'appointments'));
  const patientName = (user.displayName || user.email?.split('@')[0] || 'Student')
    .trim()
    .slice(0, 80);
  const serviceName = String(service.name).slice(0, 100);

  const batch = writeBatch(db);
  batch.set(apptRef, {
    userId: user.uid,
    serviceId: service.id,
    serviceName,
    slotId,
    date: slot.date,
    startTime: slot.startTime,
    patientName,
    status: 'booked',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(slotRef, {
    takenCount: increment(1),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `appointments/${apptRef.id}`);
  }

  await sendNotification(
    'Campus Clinic: appointment confirmed',
    `Hello ${patientName},\n\n` +
      `Your ${serviceName} appointment is booked for ${slot.date} at ${slot.startTime}.\n` +
      `Please check in on arrival to join the queue.\n\n- Campus Clinic`,
    user.email
  );

  setFlash(
    'success',
    `Booked: ${serviceName} on ${slot.date} at ${slot.startTime}. Confirmation email sent!`
  );
  window.location.href = '/my/';
}

export async function loadMyAppointments(uid) {
  await initFirebase();
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'appointments'),
        where('userId', '==', uid),
        limit(100)
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }

  const all = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) =>
      a.date === b.date
        ? a.startTime.localeCompare(b.startTime)
        : a.date.localeCompare(b.date)
    );

  return {
    today: getLocalDateString(0),
    upcoming: all.filter((a) => a.status === 'booked'),
    inQueue: all.filter((a) => a.status === 'checked_in'),
    history: all.filter((a) =>
      ['completed', 'cancelled', 'no_show'].includes(a.status)
    ),
  };
}

export async function checkInAppointment(appt) {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');

  const apptRef = doc(db, 'appointments', appt.id);
  const queueRef = doc(db, 'queueEntries', appt.id);
  const patientLabel = (user.displayName || appt.patientName || 'Student')
    .trim()
    .slice(0, 80);

  const batch = writeBatch(db);
  batch.update(apptRef, {
    status: 'checked_in',
    checkedInAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(queueRef, {
    appointmentId: appt.id,
    userId: user.uid,
    patientLabel,
    serviceName: String(appt.serviceName).slice(0, 100),
    date: appt.date,
    checkedInAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appointments/${appt.id}`);
  }

  await sendNotification(
    'Campus Clinic: you are in the queue',
    `Hello ${patientLabel},\n\n` +
      `You have checked in for ${appt.serviceName}. Watch the live queue page for your number.\n\n- Campus Clinic`,
    user.email
  );

  setFlash('success', 'Checked in! Your queue number is on the Queue page.');
  window.location.href = '/queue/';
}

export async function cancelAppointment(appt) {
  await initFirebase();
  const apptRef = doc(db, 'appointments', appt.id);
  const slotRef = doc(db, 'slots', appt.slotId);

  const batch = writeBatch(db);
  batch.update(apptRef, {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
  batch.update(slotRef, {
    takenCount: increment(-1),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appointments/${appt.id}`);
  }

  setFlash('success', 'Appointment cancelled.');
  window.location.href = '/my/';
}

export async function subscribeToLiveQueue(onRows) {
  await initFirebase();
  const today = getLocalDateString(0);
  const q = query(
    collection(db, 'queueEntries'),
    where('date', '==', today),
    limit(100)
  );

  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.checkedInAt?.toMillis ? a.checkedInAt.toMillis() : 0;
          const tb = b.checkedInAt?.toMillis ? b.checkedInAt.toMillis() : 0;
          return ta - tb;
        });

      const rows = sorted.map((entry, idx) => ({
        position: idx + 1,
        estimatedWait: idx * 15,
        ...entry,
      }));
      onRows(rows, formatReadableDate(today));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queueEntries');
    }
  );
}

export async function loadAllAppointmentsForAdmin(statusFilter = 'all') {
  await initFirebase();
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'appointments'), limit(100)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }

  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((a) => statusFilter === 'all' || a.status === statusFilter)
    .sort((a, b) =>
      a.date === b.date
        ? a.startTime.localeCompare(b.startTime)
        : a.date.localeCompare(b.date)
    );
}

export async function adminUpdateAppointments(appointments, action) {
  await initFirebase();
  const newStatus = action === 'mark_completed' ? 'completed' : 'no_show';
  const batch = writeBatch(db);
  const slotDecrements = new Map();
  let count = 0;

  for (const appt of appointments) {
    const apptRef = doc(db, 'appointments', appt.id);
    batch.update(apptRef, {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'queueEntries', appt.id));
    if (appt.status === 'booked' || appt.status === 'checked_in') {
      slotDecrements.set(appt.slotId, (slotDecrements.get(appt.slotId) || 0) + 1);
    }
    count++;
  }

  for (const [slotId, dec] of slotDecrements.entries()) {
    batch.update(doc(db, 'slots', slotId), {
      takenCount: increment(-dec),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'appointments');
  }

  return count;
}

export async function adminSendDueReminders() {
  await initFirebase();
  const user = auth.currentUser;
  if (!user) return 0;

  const today = getLocalDateString(0);
  const nowTime = getLocalTimeString();
  const [nowH, nowM] = nowTime.split(':').map(Number);
  const endMinutes = nowH * 60 + nowM + 60;
  const endH = String(Math.floor(endMinutes / 60)).padStart(2, '0');
  const endM = String(endMinutes % 60).padStart(2, '0');
  const windowEnd = `${endH}:${endM}`;

  let snap;
  try {
    snap = await getDocs(query(collection(db, 'appointments'), limit(100)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }

  const due = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter(
      (a) =>
        a.status === 'booked' &&
        a.date === today &&
        a.startTime >= nowTime &&
        a.startTime <= windowEnd
    );

  let sent = 0;
  for (const appt of due) {
    try {
      const privSnap = await getDoc(doc(db, 'users', appt.userId, 'private', 'info'));
      const email = privSnap.exists() ? privSnap.data()?.email : null;
      if (!email) continue;

      await sendNotification(
        'Campus Clinic: appointment reminder',
        `Hello ${appt.patientName},\n\n` +
          `Reminder: your ${appt.serviceName} appointment is today at ${appt.startTime}. ` +
          `Please arrive 10 minutes early.\n\n- Campus Clinic`,
        email
      );
      sent++;
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.GET,
        `users/${appt.userId}/private/info`
      );
    }
  }
  return sent;
}
