# Hospital Management System - Modules 1 and 2

This frontend demonstrates hospital sign-in, authorization and identity administration. **Use fictional data only. Never deploy this demo for real patient operations.** Production requires server-side authentication and authorization, secure session management, privacy and compliance controls, and protected audit storage. Anyone with browser access can inspect and alter this demo.

## Run locally

Use a recent Node.js release compatible with Vite 8. Development was tested with Node 26 and npm 11. In the frontend directory run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use localhost or HTTPS for browser cryptography. Static hosting needs a history fallback to index.html.

```sh
npm run lint
npm test
npm run build
npm run preview
```

After building, run `node tests/browser.mjs` with Microsoft Edge installed for a headless smoke test. It starts its own local Vite preview. Build output goes to dist.

## Demo accounts

Use the email or its part before @. The common initial password is **Demo@123** and the simulated six-digit code is **123456**. The login accordion fills the initial credentials. Password changes persist until reset.

| Role | Email |
|---|---|
| Hospital Administrator | admin@hms.demo |
| Doctor / Clinician | doctor@hms.demo |
| Nurse / Ward Staff | nurse@hms.demo |
| Receptionist / Front Desk | reception@hms.demo |
| Call Centre Agent | callcentre@hms.demo |
| Pharmacist | pharmacist@hms.demo |
| Storekeeper | storekeeper@hms.demo |
| Lab Technician | lab@hms.demo |
| Lab Verifier | labverifier@hms.demo |
| Radiology Technician | imaging@hms.demo |
| Radiologist | radiologist@hms.demo |
| Finance / Accountant | accountant@hms.demo |
| Billing / Cashier | cashier@hms.demo |
| Admission / Bed Manager | bedmanager@hms.demo |
| Surgeon | surgeon@hms.demo |
| Anaesthesiologist | anaesthesia@hms.demo |
| OT Staff / Coordinator | otstaff@hms.demo |
| Compliance / Auditor | auditor@hms.demo |
| System Administrator | sysadmin@hms.demo |
| Patient | patient@hms.demo |
| Patient Caregiver | caregiver@hms.demo |
| Suspended reception | suspended@hms.demo |
| Deactivated call centre | deactivated@hms.demo |
| Two facilities | multi@hms.demo |
| Clinician and surgeon | dual@hms.demo |
| Ward A only | restricted@hms.demo |

AI_SERVICE is a non-interactive identity without credentials. Both administrators and the accountant require MFA. Administrators select one of two facilities. The third facility is available for assignment.

## Client walkthrough

1. Open Demo accounts and choose the doctor. Inspect appointments, the clinical workspace previews and profile. Try /administration/users to show the denial page.
2. Return to the dashboard. Open the avatar menu, expire the session and sign in again. Change the theme and edit the profile mobile number.
3. Log out and choose the System Administrator. Enter the demo OTP, select a hospital and open Identity & access. Create a synthetic account, assign departments, clone a role and save a permission change. Review the resulting audit events. Use a second ordinary tab with a separate login to demonstrate revocation.
4. Sign in as the bed manager to see 21 beds with 12 occupied and 9 available. Compare the patient and caregiver portals, then switch between the two authorized dependents.
5. Sign out and request a password reset. Open the simulated reset link in the same tab within ten minutes. No messages are sent. Use only a throwaway demo password.

## Architecture

React and JSX run on Vite with Tailwind CSS, official shadcn/ui components, Lucide, React Router DOM, Redux Toolkit, React Redux, React Hook Form, Zod and Sonner. The shadcn configuration uses JavaScript and the @ alias.

- src/config contains role definitions, permission identifiers, menu entries and authorized return paths. src/mocks/data.js holds the brand, users, facilities and synthetic credentials.
- src/services/mockApi.js provides asynchronous browser-local operations. src/app/store.js synchronizes Redux slices with the service and exposes selectors.
- src/utils/authorization.js resolves the union of assigned grants and checks facilities, departments, assigned patients, own records and explicit dependents. An ungranted action is denied. The application checks route and button permissions separately. Access to identity administration is instance-wide. Facility selection sets the active context for scoped records.
- src/App.jsx owns routes, MFA enforcement, session warnings and access errors. src/layouts provides authentication, staff and portal layouts. src/components contains shared controls and the CLI-generated library.
- src/modules contains authentication, dashboards, profiles, facility selection, user management, role editing, sessions and audit history. Future business areas are preview pages. tests covers permissions, mock service transitions and browser navigation.

System roles are protected. Custom roles can be cloned and edited. A user cannot edit their own account assignments or a role they hold. Lab entry and verification, and refund requests and approval, are incompatible. Editing a user terminates their sessions. The service rechecks permissions on administrative operations.

## Storage and limitations

An ordinary session reference lives in sessionStorage. Remember me stores it in localStorage. The session registry, demo users, unsalted demo password digests, role changes and mutable audit history live under hms.demo in localStorage. Never enter a real password. This mechanism provides no real security. Sessions start with an eight-hour or seven-day lifetime and a 15-minute inactivity window. A warning appears in the final minute. MFA codes expire after two minutes with three attempts per challenge and a 30-second resend delay. Reloading during a challenge requires a fresh login.

To reset, close other demo tabs, clear site data for the local origin in browser settings, then reload. This clears other applications on that same origin as well. Use a dedicated origin for the demo.

Dashboard records and notifications are synthetic. Clinical records and workflows are outside this module. Record assignments and caregiver consents are seeded fixtures. Local storage has no transactional concurrency guarantees. The simulated reset link and deterministic OTP are for demonstrations only. Audit events can be modified or cleared in browser tools.

For production, replace the mock operations and snapshot synchronization with authenticated Node.js API calls backed by isolated hospital SQL Server databases. Enforce all grants, facility membership, record ownership, consent, session expiry and separation of duties on the server. Add secure cookies, verified MFA and recovery delivery, rate limits, credential hashing, protected audit retention and compliance review before handling patient data.
## Module 2 - Operational dashboards

The sign-in landing route is /dashboard. /dashboard/admin is also available to the Hospital Administrator. Custom roles without a built-in dashboard keep their authorized workspace links. The role selector on a multi-role account switches between its assigned dashboards.

### Guided demonstration

1. Sign in as admin@hms.demo with Demo@123 and 123456. Choose Meridian Hospital in Bengaluru. Today is anchored to 18 December 2026. Expect 248 patient visits, 186 OPD visits, 12 occupied beds, 7 emergencies and INR 1,85,000 collected. The patient total counts daily visit records. IPD and beds are current snapshots and overlap other counts.
2. Open Capacity to compare the four wards. Select a bed, a KPI or a chart segment to open a scoped read-only preview. Search the table, sort a column or inspect a row. Full business workflows remain future modules.
3. Try Yesterday, Last 7 Days, Last 30 Days, This Month, Last Month or a custom calendar range. Facility changes reset department and speciality. Clear filters combines authorized facilities. Current staff availability, stock, capacity and technical snapshots do not move back in time. The previous window is equal in length. History is finite and early periods can have partial comparisons.
4. Inspect Diagnostics, Supplies, Billing and Finance. Revenue counts gross receipts. Billed amounts include unpaid balances. Adjustments are reported separately. Professional fees represent contracted consultations only. Charts and worklists use the same filtered records. Use Export report to download the authorized KPI summary or print it.
5. Open Alerts to filter by severity and category. Read and acknowledge a demo alert. These markers are local to this browser and account and do not resolve any clinical issue. The activity timeline is separate from identity audit history.
6. Choose View as Role and search for a human role. The banner and navigation preview identify the simulated view. The authenticated administrator and real sidebar stay in place. Preview links open sample worklists. Export and acknowledgement are disabled. Choose Exit Role Preview to return. Use an actual caregiver login to switch between consented dependents.
7. Compare clinician, nursing, front desk, call centre, pharmacy, stores, laboratory, imaging, finance, billing, bed management, surgical, anaesthesia, theatre, compliance, technical and portal workspaces. AI_SERVICE has no interactive dashboard.

### Dashboard implementation

src/mocks/dashboardData.json is the single synthetic fixture, with 62 calendar days of operational data. Metadata sets the reference date. Data loads on the first dashboard visit. The service caches the static asset for the page lifetime. Refresh recalculates the scoped view and its timestamp. Reload after replacing the asset. The technical dashboard represents illustrative account and session snapshots. Live identity changes and revocation are managed in Module 1.

src/modules/dashboard/Workspace.jsx composes the board. config.js defines chart series and summary measures. services/calculations.js applies scope and calculates metrics. services/dashboardService.js connects those calculations to the authenticated session. components contains shared Recharts visualizations, filters, report actions, worklists, drawers, KPI cards, alerts and bed widgets. The application uses Geist and the existing theme with new Radix Nova components.

Run npm test and npm run lint. After npm run build run node tests/dashboard.mjs for the dashboard browser checks and node tests/browser.mjs for the role and navigation sweep. Both use Microsoft Edge. A production backend must authorize each query, projection, report and preview independently. Browser-side filtering and the publicly downloadable synthetic fixture provide no protection for real data.
