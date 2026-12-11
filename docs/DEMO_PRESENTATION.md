# 10-Minute Demo & Presentation Guide
## Campus Clinic Appointment & Queue System

**Total Time:** 10 Minutes (6 minutes presentation/walkthrough + 3 minutes live demo + 1 minute Q&A buffer)  
**Presenters:** 4–5 Team Members (split cleanly by slide & demo section)

---

## 1. Timed Slide Deck Outline & Speaker Script

### Slide 1 — Title & Problem Statement (0:00 – 1:15 | Speaker: Project Manager)
- **Title:** Campus Clinic Appointment & Queue System
- **Problem:** Students currently wait in long physical queues at the campus clinic with paper sign-in sheets, no visibility into remaining capacity, and no estimate of wait times.
- **Solution:** A web-based booking and real-time queue system with Google Sign-In, instant email confirmations, and a staff queue control panel.

### Slide 2 — Scope & 5 Core Features (1:15 – 2:15 | Speaker: Documentation Lead)
1. **Service Catalog & Slot Booking:** 4 clinic services with per-slot capacity tracking (`placesLeft`).
2. **Self Check-In & Live Queue:** Real-time Firestore `onSnapshot` queue with wait estimate `(position - 1) × 15 min`.
3. **Email Notifications (External Service):** Gmail SMTP via `nodemailer` for booking confirmations, check-in alerts, and due reminders.
4. **Staff Queue Management (`/admin/`):** Status filtering, bulk *Completed* / *No-show* updates, demo seeding, and due-reminder triggers.
5. **Visit History & Cancellation (`/my/`) + Dark Mode:** Upcoming, In Queue, and History tables with Light/Dark theme toggle.

### Slide 3 — System Architecture & UML Overview (2:15 – 3:30 | Speaker: Lead Developer)
- **Stack:** Node.js + Express 5 + TypeScript + EJS + Bootstrap 5.3.3.
- **Database & Auth:** Cloud Firestore + Firebase Auth (Google Sign-In via `signInWithPopup`).
- **Security Design (from `docs/DESIGN_AND_UML.md`):**
  - Zero-trust `firestore.rules` enforcing `email_verified == true`, strict schema validation, and PII isolation (`/users/{uid}/private/info`).
  - Atomic `writeBatch` operations (`getAfter` / `existsAfter`) so slot counts and queue entries never go out of sync.
  - Token-verified `/api/notify` endpoint preventing email spoofing.

### Slide 4 — Project Management, Risks & Testing (3:30 – 4:45 | Speaker: Tester)
- **Agile Sprints & 3-Week Role Rotation:** 4 two-week sprints (`docs/SPRINT_PLANS.md`) with rotating PM, Lead Dev, Tester, and Documentation Lead.
- **Key Risks Mitigated (`docs/RISK_REGISTER.md`):**
  - Gmail App Password restrictions on school Workspace accounts → graceful console fallback + personal Gmail SMTP option.
  - Firestore query permissions & race conditions → static limit rules + atomic batches.
- **Automated Testing (`npm test`):** 12 automated tests across 3 suites (`tests/clinic.test.ts`), plus `npm run build` (`tsc`) and `npm run lint` (`tsc --noEmit && eslint firestore.rules`).

---

## 2. Live System Demo Script (4:45 – 9:00 | 4 Minutes 15 Seconds)

> **Before starting:** Ensure the app is open, `adomakoserwaabonsu@gmail.com` has seeded the 4 services & 5 days of slots, and keep a second browser/incognito window ready for a student account (plus your Gmail inbox/server logs visible).

1. **Home Page & Dark Mode (0:45):**
   - Show the 4 clinic services (*General Consultation*, *Laboratory Test*, *Pharmacy Pickup*, *First Aid*).
   - Toggle **Dark mode / Light mode** in the navbar and refresh to show persistence.
2. **Student Booking & Email Confirmation (1:15):**
   - In the student window, click **Log in** → **Continue with Google**.
   - Select *General Consultation*, pick one of today's slots, note the green `places left` badge, and click **Confirm booking**.
   - Show the flash confirmation and open the student's inbox (or server log) to show the booking confirmation email.
3. **Check-In & Real-Time Live Queue (1:15):**
   - On **My Appointments** (`/my/`), show the **Upcoming** table, click **Check in** on today's booking.
   - Show **Live Queue** (`/queue/`) displaying `Queue number: 1` (`Now serving`), and have a second user/tab check in so Position 2 shows `~15 min` estimated wait in real time without refreshing.
4. **Staff Admin Queue Advancement & Automated Tests (1:00):**
   - Switch to the admin browser (`adomakoserwaabonsu@gmail.com`), open **Staff Admin** (`/admin/`).
   - Select Patient #1 and run **Mark selected appointments as COMPLETED**.
   - Switch back to **Live Queue** to show Patient #2 automatically promoted to **Now serving** (`#1`), and show Patient #1's **History** table updated to *Completed*.
   - Briefly show `npm test` passing **12/12 tests** in the terminal (or screenshot/test report).

---

## 3. Conclusion & Q&A (9:00 – 10:00 | All Members)
- Summarize how the system solves campus clinic congestion, recap lessons learned across the 8 weeks, and invite questions from the panel.
