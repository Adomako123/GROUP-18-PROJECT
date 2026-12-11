import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp, BOOTSTRAP_ADMIN_EMAIL } from '../src/app.js';
import {
  calculatePlacesLeft,
  estimateWaitMinutes,
  getStatusDisplay,
  isSlotBookable,
  isValidServiceId,
  safeNextUrl,
  sortQueueEntries,
} from '../src/clinic-utils.js';
import { DIRTY_DOZEN_PAYLOADS } from '../firestore.rules.test.js';

describe('Campus Clinic domain & security helpers', () => {
  it('calculates remaining slot capacity without going negative', () => {
    assert.equal(calculatePlacesLeft(5, 0), 5);
    assert.equal(calculatePlacesLeft(5, 3), 2);
    assert.equal(calculatePlacesLeft(5, 5), 0);
    assert.equal(calculatePlacesLeft(5, 8), 0);
  });

  it('determines bookable slots by date and remaining capacity', () => {
    const today = '2026-12-11';
    assert.equal(
      isSlotBookable({ date: '2026-12-11', startTime: '09:00', capacity: 5, takenCount: 4 }, today),
      true
    );
    assert.equal(
      isSlotBookable({ date: '2026-12-11', startTime: '09:00', capacity: 5, takenCount: 5 }, today),
      false
    );
    assert.equal(
      isSlotBookable({ date: '2026-12-10', startTime: '15:00', capacity: 5, takenCount: 0 }, today),
      false
    );
  });

  it('orders live queue by check-in time and estimates 15 min wait per person ahead', () => {
    const sorted = sortQueueEntries([
      { appointmentId: 'appt2', checkedInAtMillis: 2000 },
      { appointmentId: 'appt1', checkedInAtMillis: 1000 },
      { appointmentId: 'appt3', checkedInAtMillis: 3000 },
    ]);
    assert.deepEqual(
      sorted.map((x) => x.appointmentId),
      ['appt1', 'appt2', 'appt3']
    );
    assert.equal(estimateWaitMinutes(1), 0);
    assert.equal(estimateWaitMinutes(2), 15);
    assert.equal(estimateWaitMinutes(4), 45);
  });

  it('blocks open-redirect URLs and invalid service IDs', () => {
    assert.equal(safeNextUrl('/my/'), '/my/');
    assert.equal(safeNextUrl('//evil.com'), '/');
    assert.equal(safeNextUrl('https://evil.com'), '/');
    assert.equal(safeNextUrl(undefined), '/');

    assert.equal(isValidServiceId('svc_general'), true);
    assert.equal(isValidServiceId('bad..id'), false);
    assert.equal(isValidServiceId('a'.repeat(129)), false);
  });

  it('formats appointment statuses for display', () => {
    assert.equal(getStatusDisplay('booked'), 'Booked');
    assert.equal(getStatusDisplay('checked_in'), 'Checked in');
    assert.equal(getStatusDisplay('no_show'), 'No-show');
  });
});

describe('Campus Clinic Express HTTP integration', () => {
  let server: Server;
  let baseUrl: string;
  const sentEmails: Array<{ subject: string; message: string; recipient: string }> = [];

  before(async () => {
    const app = createApp({
      verifyToken: async (token: string) => {
        if (token === 'student-token') {
          return { uid: 'u1', email: 'student@example.com', emailVerified: true };
        }
        if (token === 'admin-token') {
          return { uid: 'admin1', email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: true };
        }
        if (token === 'unverified-token') {
          return { uid: 'u2', email: 'unverified@example.com', emailVerified: false };
        }
        return null;
      },
      sendEmail: async (subject: string, message: string, recipient: string) => {
        sentEmails.push({ subject, message, recipient });
      },
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves all clinic pages and dark mode toggle', async () => {
    for (const route of ['/', '/accounts/login/', '/register/', '/book/svc_general/', '/my/', '/queue/', '/admin/']) {
      const resp = await fetch(`${baseUrl}${route}`);
      assert.equal(resp.status, 200, `Expected 200 for ${route}`);
      const html = await resp.text();
      assert.ok(html.includes('themeToggle'), `Expected dark mode toggle on ${route}`);
    }
  });

  it('rejects malformed service IDs on booking page with 404', async () => {
    const resp = await fetch(`${baseUrl}/book/bad$id/`);
    assert.equal(resp.status, 404);
  });

  it('exposes Firebase client config JSON', async () => {
    const resp = await fetch(`${baseUrl}/firebase-applet-config.json`);
    assert.equal(resp.status, 200);
    const cfg = (await resp.json()) as { projectId?: string; firestoreDatabaseId?: string };
    assert.ok(cfg.projectId);
    assert.ok(cfg.firestoreDatabaseId);
  });

  it('requires verified Firebase ID token for /api/notify', async () => {
    const noAuth = await fetch(`${baseUrl}/api/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'Test', message: 'Hello' }),
    });
    assert.equal(noAuth.status, 401);

    const unverified = await fetch(`${baseUrl}/api/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer unverified-token',
      },
      body: JSON.stringify({ subject: 'Test', message: 'Hello' }),
    });
    assert.equal(unverified.status, 401);
  });

  it('prevents non-admin email spoofing on /api/notify and allows admin reminders', async () => {
    sentEmails.length = 0;

    // Non-admin attempts to specify another recipient -> server forces their own verified email
    const studentResp = await fetch(`${baseUrl}/api/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-token',
      },
      body: JSON.stringify({
        subject: 'Booking confirmed',
        message: 'Slot 09:00',
        recipient: 'victim@example.com',
      }),
    });
    assert.equal(studentResp.status, 200);
    assert.equal(sentEmails.at(-1)?.recipient, 'student@example.com');

    // Admin sends reminder to a patient
    const adminResp = await fetch(`${baseUrl}/api/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer admin-token',
      },
      body: JSON.stringify({
        subject: 'Appointment reminder',
        message: 'Arrive 10 min early',
        recipient: 'patient@example.com',
      }),
    });
    assert.equal(adminResp.status, 200);
    assert.equal(sentEmails.at(-1)?.recipient, 'patient@example.com');
  });

  it('validates required subject and message on /api/notify', async () => {
    const resp = await fetch(`${baseUrl}/api/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-token',
      },
      body: JSON.stringify({ subject: '', message: '' }),
    });
    assert.equal(resp.status, 400);
  });
});

describe('Firestore blueprint and security rules consistency', () => {
  it('covers all blueprint collections in firestore.rules with Eight Pillars protections', () => {
    const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf-8');
    const blueprint = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'firebase-blueprint.json'), 'utf-8')
    ) as { firestore: Record<string, unknown> };

    assert.ok(rules.includes("rules_version = '2';"));
    assert.ok(rules.includes('allow read, write: if false;'));
    assert.ok(rules.includes('request.auth.token.email_verified == true'));
    assert.ok(rules.includes(BOOTSTRAP_ADMIN_EMAIL));

    for (const collectionName of ['services', 'slots', 'appointments', 'queueEntries', 'users', 'admins', 'meta']) {
      assert.ok(
        rules.includes(`match /${collectionName}/`),
        `Missing rule block for /${collectionName}`
      );
      const hasBlueprintPath = Object.keys(blueprint.firestore).some((p) =>
        p.startsWith(`/${collectionName}/`)
      );
      assert.ok(hasBlueprintPath, `Missing blueprint path for /${collectionName}`);
    }

    assert.equal(DIRTY_DOZEN_PAYLOADS.length, 12);
  });
});
