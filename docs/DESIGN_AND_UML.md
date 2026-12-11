# System Design & UML Diagrams
## Campus Clinic Appointment & Queue System

---

## 1. Architecture Overview

The application uses a **hybrid web architecture**:
- **Express 5 + EJS Server (`server.ts`, `src/app.ts`)**: Serves server-rendered HTML shells, static client scripts (`public/js/clinic-firebase.js`), Firebase client configuration (`/firebase-applet-config.json`), and a Firebase-token-protected email endpoint (`POST /api/notify`) backed by `nodemailer` (`src/mailer.ts`).
- **Browser Client (`public/js/clinic-firebase.js`)**: Runs the Firebase Web Modular SDK (`11.4.0`) for Google Sign-In (`signInWithPopup`), reads/writes Firestore directly under `firestore.rules`, maintains a real-time `onSnapshot` listener on the Live Queue page, and manages the Light/Dark theme toggle via `localStorage`.
- **Cloud Firestore**: Stores `services`, `slots`, `appointments`, `queueEntries`, `users` (with split `/private/info` PII isolation), `admins`, and `meta/seed`.

### 1.1 Component & Deployment Diagram (UML)

```mermaid
flowchart LR
    subgraph Browser["Student / Staff Browser"]
        UI["EJS + Bootstrap 5.3 UI<br/>(Light / Dark Mode)"]
        SDK["public/js/clinic-firebase.js<br/>(Firebase Modular SDK v11.4.0)"]
        UI --> SDK
    end

    subgraph NodeServer["Node.js / Express Server (Port 3000)"]
        App["src/app.ts (Routes & /api/notify)"]
        Mailer["src/mailer.ts (nodemailer)"]
        App --> Mailer
    end

    subgraph Firebase["Google Firebase"]
        Auth["Firebase Auth<br/>(Google Sign-In)"]
        DB["Cloud Firestore<br/>(Enforced by firestore.rules)"]
    end

    Gmail["Gmail SMTP<br/>(smtp.gmail.com:587)"]

    Browser -- "HTTP GET pages / POST /api/notify (Bearer ID Token)" --> App
    SDK -- "signInWithPopup()" --> Auth
    SDK -- "getDocs / writeBatch / onSnapshot" --> DB
    App -- "accounts:lookup (Verify ID Token)" --> Auth
    Mailer -- "TLS SMTP (or Console Fallback)" --> Gmail
```

---

## 2. Use Case Diagram (UML)

```mermaid
flowchart LR
    Visitor(["Visitor"])
    Student(["Student / Patient"])
    Staff(["Clinic Staff / Admin"])
    GoogleAuth(["Google / Firebase Auth"])
    Gmail(["Gmail SMTP"])

    subgraph System["Campus Clinic System"]
        UC1(("Browse Clinic Services"))
        UC2(("Toggle Dark / Light Mode"))
        UC3(("Sign In with Google"))
        UC4(("Book Appointment Slot"))
        UC5(("View My Appointments & History"))
        UC6(("Cancel Appointment"))
        UC7(("Check In to Queue"))
        UC8(("Watch Live Queue & Wait Time"))
        UC9(("Initialize Demo Services & Slots"))
        UC10(("Mark Completed / No-Show"))
        UC11(("Send Due Reminders"))
    end

    Visitor --> UC1
    Visitor --> UC2
    Visitor --> UC3

    Student --> UC1
    Student --> UC2
    Student --> UC3
    Student --> UC4
    Student --> UC5
    Student --> UC6
    Student --> UC7
    Student --> UC8

    Staff --> UC3
    Staff --> UC9
    Staff --> UC10
    Staff --> UC11
    Staff --> UC8

    UC3 -.-> GoogleAuth
    UC4 -.-> Gmail
    UC7 -.-> Gmail
    UC11 -.-> Gmail
```

---

## 3. Data Model & Class Diagram (UML)

The Firestore document schema is defined in `firebase-blueprint.json` and enforced by `firestore.rules`.

```mermaid
classDiagram
    class Service {
        +string id
        +string name [1..100]
        +string description [0..500]
        +number durationMinutes [1..240]
        +timestamp createdAt
    }

    class TimeSlot {
        +string id
        +string serviceId
        +string date [YYYY-MM-DD]
        +string startTime [HH:MM]
        +number capacity [1..100]
        +number takenCount [0..capacity]
        +timestamp createdAt
    }

    class Appointment {
        +string id
        +string userId
        +string serviceId
        +string serviceName
        +string slotId
        +string date
        +string startTime
        +string patientName
        +enum status [booked|checked_in|completed|cancelled|no_show]
        +timestamp checkedInAt?
        +timestamp createdAt
        +timestamp updatedAt
    }

    class QueueEntry {
        +string appointmentId
        +string userId
        +string patientLabel
        +string serviceName
        +string date
        +timestamp checkedInAt
    }

    class UserPublicProfile {
        +string uid
        +string displayName [1..80]
        +timestamp createdAt
        +timestamp updatedAt
    }

    class UserPrivateInfo {
        +string email [3..160]
        +timestamp updatedAt
    }

    class AdminMarker {
        +string uid
        +timestamp createdAt
    }

    Service "1" --> "0..*" TimeSlot : offers
    TimeSlot "1" --> "0..*" Appointment : reserves
    UserPublicProfile "1" --> "1" UserPrivateInfo : isolates PII
    UserPublicProfile "1" --> "0..*" Appointment : books
    Appointment "1" --> "0..1" QueueEntry : enters queue on check-in
    UserPublicProfile "0..1" --> "0..1" AdminMarker : grants staff role
```

---

## 4. Sequence Diagram — Booking, Check-In & Queue Completion

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as Browser (clinic-firebase.js)
    participant FS as Cloud Firestore
    participant API as Express (/api/notify)
    participant SMTP as Gmail SMTP
    actor A as Clinic Staff

    Note over S,FS: 1. Book Appointment (Atomic Batch)
    S->>UI: Select time slot & click Confirm booking
    UI->>FS: writeBatch: set(appointments/id, booked) + update(slots/id, takenCount + 1)
    FS-->>UI: Committed (verified by firestore.rules getAfter)
    UI->>API: POST /api/notify (Bearer ID Token)
    API->>SMTP: Send booking confirmation email
    API-->>UI: 200 OK

    Note over S,FS: 2. Check In & Live Queue (Atomic Batch)
    S->>UI: Click "Check in" on /my/
    UI->>FS: writeBatch: update(appointments/id, checked_in) + set(queueEntries/id)
    FS-->>UI: Committed (verified by existsAfter)
    UI->>API: POST /api/notify (check-in alert)
    API->>SMTP: Send queue alert email
    S->>UI: View /queue/ (onSnapshot)
    FS-->>UI: Real-time queue position & est. wait = (pos - 1) * 15 min

    Note over A,FS: 3. Staff Advances Queue
    A->>UI: Select checked-in patient in /admin/ -> Mark COMPLETED
    UI->>FS: writeBatch: update(appointments/id, completed) + delete(queueEntries/id) + decrement(slot.takenCount)
    FS-->>UI: Queue updates live for waiting students
```

---

## 5. Appointment State Machine Diagram (UML)

```mermaid
stateDiagram-v2
    [*] --> booked : Student books available slot\n(slots.takenCount + 1)
    booked --> cancelled : Student cancels\n(slots.takenCount - 1)
    booked --> checked_in : Student checks in on appointment date\n(creates queueEntries doc)
    booked --> no_show : Staff marks No-show\n(slots.takenCount - 1)
    checked_in --> completed : Staff marks Completed\n(deletes queueEntries doc, slots.takenCount - 1)
    checked_in --> no_show : Staff marks No-show\n(deletes queueEntries doc, slots.takenCount - 1)
    completed --> [*]
    cancelled --> [*]
    no_show --> [*]
```

---

## 6. Security & Validation Design

1. **Zero-Trust Firestore Rules (`firestore.rules`)**:
   - Default deny catch-all (`match /{document=**} { allow read, write: if false; }`).
   - Verified email mandate (`request.auth.token.email_verified == true`) on all write operations.
   - Strict schema validation (`hasAll`, `hasOnly`, type/length bounds, regex ID checks) and `affectedKeys().hasOnly(...)` on every update.
   - Atomic cross-document integrity using `getAfter(...)` (slot capacity accounting) and `existsAfter(...)` (queue entry creation on check-in).
   - PII isolation in `/users/{uid}/private/info` readable only by the owner or verified clinic staff.
2. **Server Route Protection (`src/app.ts`)**:
   - `POST /api/notify` verifies the Firebase ID token against Google Identity Toolkit (`accounts:lookup`) and locks non-admin recipients to the caller's own verified email.
   - `safeNextUrl` strips non-relative redirect targets on login.
3. **Module Structure**:
   - `server.ts`: HTTP server bootstrap on `0.0.0.0:3000`.
   - `src/app.ts`: Express app factory (`createApp`) enabling isolated integration tests.
   - `src/clinic-utils.ts`: Pure domain logic (slot capacity, queue ordering, wait estimates, sanitization).
   - `src/mailer.ts`: Gmail SMTP transport with safe console fallback.
   - `public/js/clinic-firebase.js`: Firebase client SDK wrapper with startup `testConnection()` and structured `handleFirestoreError()`.
   - `tests/clinic.test.ts`: Automated unit, HTTP integration, and rules/blueprint consistency test suite (`npm test`).
