# Sprint Plans & Role Rotation Schedule
## Campus Clinic Appointment & Queue System (Weeks 1–8)

---

## 1. Team Role Rotation (Every 3 Weeks)

> Fill in your 4–5 team member names in the table below before final submission.

| Role | Rotation 1 (Weeks 1–3) | Rotation 2 (Weeks 4–6) | Rotation 3 (Weeks 7–8) |
|---|---|---|---|
| **Project Manager** | Member A | Member B | Member C |
| **Lead Developer** | Member B | Member C | Member D |
| **Tester** | Member C | Member D | Member A |
| **Documentation Lead** | Member D | Member A | Member B |
| *(Optional 5th Member — DevOps / UI Support)* | Member E | Member E | Member E |

---

## 2. Sprint Breakdown (4 Two-Week Sprints)

### Sprint 1 (Weeks 1–2): Problem Discovery, Requirements & Foundation
**Sprint Goal:** Define campus clinic problem, scope 5 core features, design initial architecture, and set up repository.

| Task ID | Task Description | Owner Role | Deliverable / Status |
|---|---|---|---|
| S1-1 | Initialize GitHub repository, branching rules, and MIT License setup | Project Manager | Repo created & team access verified |
| S1-2 | Gather requirements & draft initial SRS, Use Case, and Class diagrams | Documentation Lead | Initial SRS & UML drafts |
| S1-3 | Set up Node.js + Express + TypeScript + EJS project skeleton & Bootstrap UI | Lead Developer | Running app shell on port 3000 |
| S1-4 | Define initial test plan and acceptance criteria for booking & queue flows | Tester | Test plan template |

**Sprint 1 Review Outcome:** Core project structure boots cleanly; 5 core features and scope agreed.

---

### Sprint 2 (Weeks 3–4): Core Booking, Check-In & External Email Service
**Sprint Goal:** Implement service browsing, slot capacity booking, student appointments dashboard, and Gmail SMTP email integration.

*(Role Rotation 1 → Rotation 2 happens at end of Week 3 with handoff review.)*

| Task ID | Task Description | Owner Role | Deliverable / Status |
|---|---|---|---|
| S2-1 | Implement service catalog (`/`), slot booking (`/book/:serviceId`), and capacity calculation | Lead Developer | Completed |
| S2-2 | Implement My Appointments (`/my/`) with Upcoming, In Queue, History, and Cancel flows | Lead Developer | Completed |
| S2-3 | Integrate Gmail SMTP external service (`src/mailer.ts` via `nodemailer`) with console fallback | Lead Developer | Completed |
| S2-4 | Write unit test cases for slot capacity, wait-time formula, and redirect/ID validation | Tester | Completed |
| S2-5 | Update SRS functional requirements (`FR-1` to `FR-6`) and Sequence diagram | Documentation Lead | Completed |

**Sprint 2 Review Outcome:** Students can book slots, cancel bookings, and trigger confirmation emails.

---

### Sprint 3 (Weeks 5–6): Persistent Firestore Database, Google Auth, Live Queue & Dark Mode
**Sprint Goal:** Migrate persistence to Cloud Firestore with hardened security rules, real-time live queue (`onSnapshot`), staff admin panel, and dark mode.

*(Role Rotation 2 → Rotation 3 happens at end of Week 6 with handoff review.)*

| Task ID | Task Description | Owner Role | Deliverable / Status |
|---|---|---|---|
| S3-1 | Provision Firebase Firestore & Authentication; create `firebase-blueprint.json` | Lead Developer | Completed |
| S3-2 | Author & lint `firestore.rules` (Eight Pillars, PII isolation, atomic batches) and deploy rules | Lead Developer | Completed |
| S3-3 | Implement real-time Live Queue (`/queue/`), Staff Admin (`/admin/`), and one-click demo seeding | Lead Developer | Completed |
| S3-4 | Implement Light/Dark mode toggle (`localStorage` + Bootstrap `data-bs-theme`) | Lead Developer | Completed |
| S3-5 | Run security rules audit (`security_spec.md` Dirty Dozen) and fix list-query rules | Tester | Completed |
| S3-6 | Update Design & UML document (`docs/DESIGN_AND_UML.md`) to reflect Firestore schema | Documentation Lead | Completed |

**Sprint 3 Review Outcome:** Full persistent multi-user clinic queue running on Firestore with Google Sign-In and dark mode.

---

### Sprint 4 (Weeks 7–8): Automated Testing, Hardening & Final Submission
**Sprint Goal:** Complete automated test suite (`npm test`), finalize all Week 8 deliverables, verify live Gmail + Firestore demo, and rehearse 10-minute presentation.

| Task ID | Task Description | Owner Role | Deliverable / Status |
|---|---|---|---|
| S4-1 | Implement runnable automated test suite (`tests/clinic.test.ts`, `npm test` — 12 passing tests) | Tester | Completed |
| S4-2 | Run `npm run build`, `npm run lint` (`tsc` + `eslint firestore.rules`), and end-to-end UAT | Tester | Completed |
| S4-3 | Finalize SRS (`docs/SRS.md`), UML Diagrams (`docs/DESIGN_AND_UML.md`), Risk Register, and Sprint Plans | Documentation Lead | Completed |
| S4-4 | Verify GitHub commit history from all team members & prepare 10-minute demo slides | Project Manager | Ready for Week 8 |
| S4-5 | Each member writes individual 1-page reflection linking project to ≥ 2 course units | All Members | Week 8 Submission |

---

## 3. Definition of Done (DoD)
A feature or sprint task is considered **Done** only when:
1. Code compiles (`npm run build`) and passes type-checking & Firestore rules linting (`npm run lint`).
2. Automated tests pass (`npm test` — 0 failures).
3. Changes are committed and pushed to GitHub under the responsible member's account.
4. Related SRS, UML, or Test Plan documentation is updated.
