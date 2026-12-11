# Individual One-Page Reflection (Template & Guide)
## Campus Clinic Appointment & Queue System

> **Instructions:** Each team member must submit their own personalized **1-page (~350–500 words)** reflection in their own words. Use the template below and replace the bracketed sections with your own specific experiences, commits, and reflections.

---

## Reflection Template

**Name:** [Your Full Name]  
**Student ID:** [Your Student ID]  
**Repository:** `LAZARUSANON/campus-clinic-project`  
**Roles Held:** [e.g., Weeks 1–3: Tester | Weeks 4–6: Documentation Lead | Weeks 7–8: Lead Developer]

### 1. My Contributions & Role Rotation Experience
Over the 8-week project, I collaborated in a team of [4/5] to build the **Campus Clinic Appointment & Queue System**. Rotating roles every three weeks exposed me to different sides of software delivery. During my rotation as **[Role 1]**, I worked on **[specific task, e.g., drafting the SRS use cases / building the slot booking flow / writing unit and HTTP integration tests in `tests/clinic.test.ts`]**. Later, as **[Role 2]**, I took responsibility for **[specific task, e.g., configuring Firestore security rules, verifying Gmail SMTP delivery, or maintaining the risk register and sprint backlog]**. Working through Git branches and pull requests taught me how clear commit messages and handoff notes prevent merge conflicts when another teammate takes over a role.

### 2. Linking the Project to Course Units
*(Choose at least **two** units from your course and connect them directly to real work in this project.)*

- **Unit 1 — [e.g., Requirements Engineering & Software Design / UML]:**  
  Translating a real campus clinic problem into a formal Software Requirements Specification (`docs/SRS.md`) and UML diagrams (`docs/DESIGN_AND_UML.md`) forced us to clarify edge cases before coding. For instance, modeling the appointment state machine (`booked → checked_in → completed / no_show / cancelled`) made it clear that cancelled and completed appointments must release slot capacity, and that a single clinic-wide daily queue ordered by server check-in time was a practical scope boundary for an 8-week build.

- **Unit 2 — [e.g., Software Testing, Quality Assurance & Security / Database Systems]:**  
  Migrating from an in-memory store to **Cloud Firestore** showed why security and testing must be designed together. Writing `firestore.rules` required thinking like an attacker—isolating student email addresses under `/users/{uid}/private/info`, using atomic `writeBatch` updates (`getAfter` and `existsAfter`) to prevent overbooking, and debugging a real `Missing or insufficient permissions` error caused by Firestore's static query analyzer. Adding automated tests (`npm test`, 12 passing tests) and ESLint security rules checks gave us repeatable proof that critical behavior like capacity math, open-redirect protection, and `/api/notify` token checks remained intact after changes.

### 3. Challenges Faced & Personal Takeaway
My biggest challenge was **[describe a concrete technical or teamwork hurdle—for example, configuring Google App Passwords when institutional email restricted them, debugging cross-origin iframe authentication, or coordinating Week 6 role handoffs]**. Solving it taught me to verify assumptions early, document workarounds cleanly (such as our console fallback for email delivery), and keep tests and documentation synchronized with code. Overall, this project bridged theory and practice by showing how requirements, architecture, security, testing, and teamwork fit together in a working system.
