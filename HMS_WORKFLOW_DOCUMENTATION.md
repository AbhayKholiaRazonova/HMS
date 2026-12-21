# How operations work

> Updated booking policy supersedes earlier booking instructions. Only a Doctor Personal Assistant with an active assignment can hold a slot, book a new visit, schedule a follow-up or allocate a waitlisted slot for their assigned doctor. Use pa1 for Dr Arjun Menon. Reception retains registration and check-in. Existing cancellation and rescheduling rules are unchanged.

Run npm ci in frontend and start npm run dev. Use a single browser profile with synthetic information. The application has no server. See HMS_DEMO_GUIDE.md for account switching.

## Shared implementation

- src/mocks/dashboardData.json supplies registry identities, facility lists, staff, providers, beds, theatres, dashboard history, reference date and operations configuration. Edit metadata.referenceDate for a new reference date before starting a fresh scenario. Increase operations.version to start a fresh storage namespace.
- The Redux authentication session supplies the current user and selected facility. The lazy /work route lists authorized queues. /work/3 through /work/21 address them directly. Append ?record=ID to open a permitted detail. The existing doctor schedule remains available separately.
- src/modules/operations/flows.js declares stage transitions, required fields and built-in role grants. Each row has an immutable ID, workflow, patient reference where relevant, parent, status, fields and history. The application uses the existing shadcn Card, Dialog, Button, Select, Badge, Input, AlertDialog and Command components, React Hook Form, Zod and Recharts.
- engine.js initial(db, facility) constructs the working state. visible(state, user, module, dependent) filters records. choices(state, user, row) supplies dependent form choices. transition(state, user, module, id, label, input, dependent) validates the stage, role, references and fields before changing a copy. Errors discard the copy. Financial amounts use integer paise. The input forms accept whole rupees.
- service.js readState and save use localStorage keys hms.ops.<version>.<facility>. Saving checks the current mock session and compares the snapshot before writing. This cannot guarantee cross-tab transaction isolation. Storage changes trigger reloads. Reset Demo Data in /work/21 clears the current facility's operational changes including local history, after confirmation. Accounts, security logs and other facilities remain.
- projections.js merges operational changes into existing dashboard datasets at query time. Historical dashboard activity is read-only. Workspace counts and dashboard date ranges cover different populations. Department filtering, historical assignments and synthetic historical charges can affect dashboard totals.
- Reports and assistant operate locally. JSON export includes grouped values and reviewer ID. Reviews are logged locally and export requires review of the current snapshot. No remote AI, bank, SMS, PACS, insurer or clinical integration is called.

## Verification and pending decisions

Run npm run format:check, npm run lint, npm test, npm run build and node tests/operations.mjs. The last command uses a local Vite preview and Playwright with Edge. The operations tests exercise service transitions using synthetic form values. They do not certify clinical correctness or every browser path.

Before production, agree clinical sign-off, identity matching, dependent consent, data retention, charge policies, tax, payer rules, role boundaries, compensation compliance, approval limits and emergency override policies. Replace local storage and client-side grants with authenticated server APIs, hospital isolation, row-level authorization, transactional inventory and bed reservations, idempotency, concurrency checks and immutable audit storage. Use versioned contracts, secure document storage, real delivery adapters and server-enforced privacy controls. Never use real data in this build.

## Extended local data

The operations section of dashboardData.json contains sample documents, accounts, journal balances, calendar windows, provider leave, safety confirmation lists, inventory locations, rules and analyzer samples. configure in advanced.js merges missing keys into previously saved facility state. Detailed reports in statements.js combine local postings with opening entries. Stored uploads are base64 content in browser storage, without malware scanning or encryption. Only use synthetic files.

The simulator has no background worker. The active browser enforces hold times, checks reservation deadlines and queues bounded reminder messages on manual runs. Automation does not issue clinical orders, issue payments or contact external services. The current demo period is treated as one accounting period. Production policy evaluation, clinical safety and accounting correctness require independent validation.

## Doctor directory and booking

The administrator maintains provider profiles under /doctors. An account is linked separately after saving a profile. The schedule supports weekdays, start and end time, fixed minutes or capacity, and leave ranges. Existing appointments on leave are retained for manual review. PA changes invalidate prior sessions through user management.

The /booking wizard uses the selected facility. It narrows doctors by department and speciality, checks capacity, holds the selected time, accepts an existing UHID or new registration, and rechecks availability on confirmation. The phone, walk-in and assigned PA channels share the same state. Front desk handles arrival and queue tokens. The clinician requests follow-up during assessment. Booking staff schedule the request for the original UHID. An admission request is separate from the booking and requires the bed team.

Revenue reporting is on /revenue. Dashboard groups are operational counts for the selected period. They overlap and must not be summed to calculate total registrations.


In Doctor Management select a weekday, enable availability and add consultation sessions. Duration mode respects both the end time and the session ceiling. Capacity mode spreads starts across available minutes, skipping breaks. Copy replaces the target weekday. Save after reviewing affected bookings. Select a scheduled date in Booking Management to see the same slots. In a follow-up select an existing UHID and optionally a prior appointment. For new visits review possible matches before confirmation.
