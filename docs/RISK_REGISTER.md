# Risk Register
## Campus Clinic Appointment & Queue System

**Project Duration:** 8 Weeks  
**Methodology:** Agile / Iterative Sprints with 3-Week Role Rotation  

---

## 1. Risk Scoring Matrix

- **Likelihood (L):** 1 (Rare) – 5 (Almost Certain)
- **Impact (I):** 1 (Negligible) – 5 (Severe / Project-Blocking)
- **Risk Score (L × I):**
  - **15–25 (High):** Immediate mitigation & weekly monitoring required
  - **8–14 (Medium):** Active mitigation plan & contingency owner
  - **1–7 (Low):** Monitor periodically

---

## 2. Project & Technical Risk Register

| Risk ID | Category | Risk Description | L | I | Score | Severity | Mitigation Strategy | Contingency Plan | Owner |
|---|---|---|---|---|---|---|---|---|---|
| **R-01** | Security / Data | **Unauthorized Firestore Access or PII Leakage** (e.g., students reading other patients' emails or tampering with appointment statuses) | 3 | 5 | **15** | **High** | Isolate emails in `/users/{uid}/private/info`; enforce `firestore.rules` with `email_verified == true`, strict field allowlists (`hasAll`/`hasOnly`), and ESLint rules checks (`eslint firestore.rules`). | Run `security_spec.md` Dirty Dozen audit, patch rules immediately, and redeploy via `DeployRules`. | Lead Developer |
| **R-02** | External Service | **Gmail SMTP Blocking or Credential Failure** (e.g., university Google Workspace accounts disabling App Passwords or network blocking port 587) | 4 | 3 | **12** | **Medium** | Use a personal Gmail account with 2-Step Verification and App Password in environment secrets (`GMAIL_USER`, `GMAIL_APP_PASSWORD`). | Graceful fallback in `src/mailer.ts` logs formatted notifications to server console so booking and check-in demos never crash. | Lead Developer |
| **R-03** | Data Integrity | **Slot Overbooking / Queue Sync Race Condition** (two students booking the last slot or checking in without a live queue entry) | 3 | 4 | **12** | **Medium** | Execute booking, cancellation, check-in, and staff completion as atomic Firestore `writeBatch` operations backed by `getAfter` and `existsAfter` rules. | Staff Admin (`/admin/`) can review and reconcile appointment statuses (`completed` / `no_show`). | Lead Developer |
| **R-04** | Authentication | **Cross-Origin Iframe Cookie / Auth Blocking** (browsers blocking `SameSite=Lax` cookies or popup auth inside hosted previews) | 3 | 4 | **12** | **Medium** | Use Firebase Auth `signInWithPopup` + verified Bearer ID tokens (`POST /api/notify`) instead of fragile cross-site session cookies. | Allowlist preview and production domains in Firebase Auth authorized domains. | Lead Developer |
| **R-05** | Database / Quota | **Firestore Free-Tier Read/Write Quota Exhaustion** during testing or demo | 2 | 4 | **8** | **Medium** | Bound all Firestore queries (`limit(50)`/`limit(100)`), use one-time `getDocs` on most pages, restrict `onSnapshot` solely to `/queue/`, and guard demo seeding with `/meta/seed`. | Monitor Firebase Console usage; upgrade or wait for daily Pacific midnight quota reset. | Project Manager |
| **R-06** | Team / Process | **Uneven GitHub Contributions or Role Handoff Friction** during 3-week rotations | 3 | 4 | **12** | **Medium** | Enforce feature branches + pull requests, review commit logs weekly at sprint reviews, and maintain a handoff checklist between rotations. | Project Manager reassigns unstarted tasks early in Week 3 / Week 6 to ensure all members contribute commits. | Project Manager |
| **R-07** | Quality / Testing | **Regressions Breaking Core Flows Before Week 8 Demo** | 2 | 4 | **8** | **Medium** | Maintain automated unit, HTTP integration, and rules-consistency tests (`npm test` — 12 tests) alongside `npm run build` and `npm run lint`. | Freeze feature additions 48 hours before demo; run full regression checklist (`npm test` + manual walkthrough). | Tester |
| **R-08** | Availability | **Unseeded Empty Database on Fresh Deployment** (new Firestore instance has no services/slots) | 3 | 3 | **9** | **Medium** | Provide one-click admin initialization (**Initialize Demo Clinic Services & Time Slots**) on `/` and `/admin/` plus clear UI prompt. | Admin signs in (`adomakoserwaabonsu@gmail.com`) and seeds 4 services and 80 slots in one click. | Documentation Lead |
| **R-09** | Usability | **Accessibility / Eye Strain in Varied Lighting Environments** | 2 | 2 | **4** | **Low** | Provide Bootstrap 5.3 Light/Dark mode toggle in the navbar persisted in `localStorage` with adaptive `bg-body` / `bg-body-tertiary` classes. | Default safely to Light mode if `localStorage` is unavailable. | Documentation Lead |
| **R-10** | Schedule | **Documentation Falling Behind Code Changes** (SRS, UML, and Test Plan outdated after Firebase migration) | 3 | 3 | **9** | **Medium** | Update `docs/SRS.md`, `docs/DESIGN_AND_UML.md`, and test results at the end of every sprint. | Dedicate Sprint 4 (Weeks 7–8) to finalizing documentation, UML diagrams, and presentation rehearsal. | Documentation Lead |
