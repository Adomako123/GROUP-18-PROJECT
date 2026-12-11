# Software Requirements Specification (SRS)
## Campus Clinic Appointment & Queue System

**Version:** 1.0 (Final)  
**Date:** December 11, 2026  
**Repository / Project:** Campus Clinic Project (`campus-clinic`)

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, security, and interface requirements for the **Campus Clinic Appointment & Queue System**. It serves as the authoritative specification for developers, testers, clinic staff, and academic reviewers.

### 1.2 Scope
The Campus Clinic Appointment & Queue System replaces manual paper sign-in sheets and physical waiting-room congestion at a campus health center with a web-based booking and real-time queue platform. Students sign in with Google, browse clinic services, reserve available time slots, check in upon arrival, track their live queue position and estimated wait time, manage upcoming or past appointments, and receive email confirmations and reminders. Clinic staff manage the live queue through a protected admin interface.

### 1.3 Definitions, Acronyms, and Abbreviations
- **SRS**: Software Requirements Specification
- **RBAC**: Role-Based Access Control
- **PII**: Personally Identifiable Information (e.g., email addresses)
- **SMTP**: Simple Mail Transfer Protocol
- **Slot**: A bookable clinic appointment window for a specific service, date, and start time with fixed capacity.
- **Queue Entry**: An active, checked-in patient record displayed on the daily live queue.

### 1.4 System Overview
The system is built as a TypeScript/Node.js Express web application rendering Bootstrap 5.3.3 EJS views, backed by **Firebase Authentication** (Google Sign-In), **Cloud Firestore** (persistent NoSQL database with strict security rules), and **Gmail SMTP** (via `nodemailer`) for outbound email notifications.

---

## 2. Overall Description

### 2.1 User Classes and Characteristics
1. **Visitor (Unauthenticated User)**
   - Can browse the clinic service catalog on the home page and toggle light/dark theme.
   - Must sign in to book slots, view personal appointments, or view the live queue.
2. **Student / Patient (Authenticated & Email-Verified User)**
   - Signs in via Google Sign-In (`signInWithPopup`).
   - Can book available time slots, view upcoming/active/past appointments, cancel booked appointments, check in on the appointment date, and monitor the real-time queue.
3. **Clinic Staff / Administrator**
   - Authenticated user authorized via `/admins/{uid}` or the configured admin email (`adomakoserwaabonsu@gmail.com`).
   - Can initialize demo services and slots, filter all appointments, mark appointments as `Completed` or `No-show`, and trigger due reminder emails for appointments within the next 60 minutes.

### 2.2 Operating Environment
- **Server Runtime**: Node.js 22+, Express 5, TypeScript, EJS template engine, listening on port `3000` (`0.0.0.0`).
- **Database & Auth**: Google Firebase (Firestore Enterprise Edition + Firebase Auth Google Provider).
- **Client Browsers**: Modern desktop and mobile browsers supporting ES Modules, `localStorage`, and CSS Bootstrap 5.3.3 (light and dark modes).
- **Email Service**: Gmail SMTP (`smtp.gmail.com:587` TLS) when `GMAIL_USER`, `GMAIL_APP_PASSWORD`, and `DJANGO_EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend` are set; server console output otherwise.

### 2.3 Design Constraints & Simplifications
- **Single Daily Clinic Queue**: Checked-in patients across all services share one clinic-wide daily queue ordered by server-generated `checkedInAt` timestamp (documented simplification).
- **Wait Time Formula**: Estimated wait time is calculated deterministically as `(position - 1) × 15` minutes (average 15 minutes per patient).
- **Slot Capacity Rule**: Active slot occupancy (`takenCount`) counts appointments with status `booked` or `checked_in`. Cancelled, completed, and no-show appointments release their capacity (`takenCount - 1`).
- **Zero-Trust Security Rules**: All client reads/writes to Firestore are enforced server-side by `firestore.rules` with `request.auth.token.email_verified == true` and atomic `writeBatch` invariants (`getAfter` / `existsAfter`).

---

## 3. Functional Requirements

### FR-1: Authentication & Profile Management
- **FR-1.1**: Users shall authenticate using Google Sign-In via `signInWithPopup` at `/accounts/login/` or `/register/`.
- **FR-1.2**: On sign-in, the system shall store the user's non-PII `displayName` in `/users/{uid}` and isolate their verified email in `/users/{uid}/private/info`.
- **FR-1.3**: Protected routes (`/book/:serviceId`, `/my/`, `/queue/`, `/admin/`) shall redirect unauthenticated users to `/accounts/login/?next=<path>`, validating `next` to block open-redirect URLs (`//` or external origins).

### FR-2: Service Catalog & Demo Initialization
- **FR-2.1**: The home page (`/`) shall display all clinic services from `/services` (name, description, duration in minutes).
- **FR-2.2**: Clinic admins shall be able to seed the 4 default services (*General Consultation* 15 min, *Laboratory Test* 20 min, *Pharmacy Pickup* 10 min, *First Aid* 15 min) and 5 days of time slots (`09:00`, `11:00`, `13:00`, `15:00`, capacity 5) once, guarded by `/meta/seed`.

### FR-3: Appointment Booking
- **FR-3.1**: Authenticated students selecting a service (`/book/:serviceId/`) shall see upcoming (`date >= today` in `Africa/Accra`) non-full slots grouped by date, with remaining `placesLeft` badges.
- **FR-3.2**: Confirming a booking shall execute an atomic Firestore `writeBatch` that creates an appointment (`status: 'booked'`) in `/appointments` and increments `/slots/{slotId}.takenCount` by `1`.
- **FR-3.3**: Firestore security rules shall reject bookings if `takenCount >= capacity` or if `takenCount` is not incremented atomically.

### FR-4: My Appointments, Cancellation & Self Check-In
- **FR-4.1**: `/my/` shall display the signed-in student's appointments partitioned into **Upcoming** (`booked`), **In queue today** (`checked_in`), and **History** (`completed`, `cancelled`, `no_show`).
- **FR-4.2**: Students may cancel a `booked` appointment via an atomic batch that sets `status: 'cancelled'` and decrements `slots/{slotId}.takenCount` by `1`.
- **FR-4.3**: On the appointment date (`date == today`), students may click **Check in**, executing an atomic batch that updates `status: 'checked_in'`, sets `checkedInAt` to `serverTimestamp()`, and creates a non-PII entry in `/queueEntries/{appointmentId}`.

### FR-5: Live Queue Status & Estimated Wait
- **FR-5.1**: `/queue/` shall subscribe to today's `/queueEntries` in real time using Firestore `onSnapshot`, ordered ascending by `checkedInAt`.
- **FR-5.2**: Position `1` shall display `"Now serving"`; subsequent positions shall display `~(position - 1) * 15 min`.
- **FR-5.3**: The signed-in user's own queue position and estimated wait shall be highlighted in a banner at the top of the page.

### FR-6: Email Notifications (`POST /api/notify`)
- **FR-6.1**: The system shall send email notifications upon (a) booking confirmation, (b) check-in confirmation, and (c) staff-triggered due reminders for `booked` appointments starting within the next 60 minutes.
- **FR-6.2**: `POST /api/notify` shall verify the caller's Firebase ID token (`Authorization: Bearer <token>`) and require `emailVerified == true`.
- **FR-6.3**: Non-admin callers shall only be allowed to send notifications to their own verified email address; clinic admins may send reminder emails to scheduled patients.

### FR-7: Staff Queue Management (`/admin/`)
- **FR-7.1**: Only verified clinic admins shall view and act on `/admin/`.
- **FR-7.2**: Staff shall filter appointments by status (`all`, `checked_in`, `booked`, `completed`, `no_show`).
- **FR-7.3**: Staff may bulk-mark selected appointments as `completed` or `no_show`; doing so atomically updates `/appointments`, removes any corresponding `/queueEntries` document, and decrements `slots/{slotId}.takenCount` for active slots.

### FR-8: Accessibility & Dark Mode
- **FR-8.1**: All pages shall provide a Light/Dark mode toggle in the navigation bar powered by Bootstrap `data-bs-theme` and persisted in `localStorage`.

---

## 4. Non-Functional Requirements

### NFR-1: Security & Privacy
- PII (`email`) is strictly isolated in `/users/{uid}/private/info` and inaccessible to other students.
- `queueEntries` exposes only non-PII `patientLabel` and `serviceName`.
- Firestore security rules enforce strict field allowlists (`hasAll`/`hasOnly`), string/number bounds, immutable creation timestamps, server-time checks (`request.time`), and owner/admin access controls.
- Open-redirect protection (`safeNextUrl`) rejects protocol-relative and external URLs.

### NFR-2: Reliability & Consistency
- Slot capacity and live queue synchronization rely on atomic Firestore `writeBatch` operations validated by `getAfter`/`existsAfter` rules, preventing orphaned queue entries or phantom capacity leaks.
- Email delivery degrades gracefully to console logging if SMTP credentials are absent or unreachable.

### NFR-3: Performance & Quota Efficiency
- Queries are bounded (`limit(50)` for services, `limit(100)` for slots, appointments, and queue entries).
- Real-time `onSnapshot` listeners are restricted solely to `/queue/` and unsubscribed on `beforeunload`; all other pages use one-time `getDocs`/`getDoc` reads.

### NFR-4: Maintainability & Testability
- Domain helpers (`src/clinic-utils.ts`) and Express app factory (`src/app.ts`) are decoupled from network startup (`server.ts`) to support fast automated testing (`npm test`).
- TypeScript strict mode (`tsc --noEmit`) and Firestore rules linting (`eslint firestore.rules`) verify code and rule quality before deployment.

---

## 5. External Interface Requirements

- **User Interface**: Responsive HTML5 / Bootstrap 5.3.3 pages rendered via EJS (`views/`), featuring navbar navigation, flash alerts, card grids, radio-button slot pickers, status tables, and theme persistence.
- **Database Interface**: Firebase Web Modular SDK v11.4.0 (`firebase-app`, `firebase-auth`, `firebase-firestore`) targeting named Firestore database `ai-studio-campusclinicproj-f97dfc69-901e-454a-87d5-18f23445190a`.
- **Authentication API**: Firebase Auth Google OAuth popup (`signInWithPopup`) + Google Identity Toolkit REST (`accounts:lookup`) for server-side ID token verification.
- **Email Interface**: `nodemailer` SMTP transport (`smtp.gmail.com:587`) configured via `GMAIL_USER`, `GMAIL_APP_PASSWORD`, and `DJANGO_EMAIL_BACKEND`.
