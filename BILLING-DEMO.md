# Hospital billing and pharmacy demo

Use synthetic patients only. Run `npm run dev` in `Frontend/frontend`. Use one browser profile, one origin and one facility throughout. The app uses local browser storage and simulated payments. No deployment is required.

## Accounts

Use `Demo@123` for the built-in demo users and `123456` when the demo asks for an OTP. Select Meridian Hospital in Bengaluru.

| Username | What to demonstrate |
| --- | --- |
| reception | Registration, service request, status, financial document handover and lab pickup |
| cashier | Acceptance, billing, collection and receipt |
| accountant | Independent reviews, reconciliation and reporting |
| pharmacist | External prescriptions, hospital orders, availability, dispensing and returns |
| doctor | Clinical encounter, signed prescriptions and lab orders |
| labassistant / lab / labverifier | Collection, testing and verified report release |
| imaging / radiologist | Separate imaging and authorization workflow |
| admin | Monitoring, service catalogue, pharmacy policy, staff access and queue recovery |

### Presentation case

Admin → Billing → Service catalogue & pharmacy policy → Import Riya treatment. This optional synthetic snapshot includes a paid OPD visit and a linked admission. Search UH-DEMO-RIYA as cashier and select the incoming IPD account. Confirm ₹35,400 gross, ₹1,000 concession, ₹1,200 received and ₹33,200 due. The snapshot demonstrates billing, without changing live stock or assigning a real bed.

### 1. Start with a service that needs no laboratory order

1. Sign in as reception. Open Billing, then New bill. Select an existing patient. Leave the visit blank for a separate visit. Choose OPD, Dressing and quantity 1. Confirm. Record the visit and bill numbers.
2. Sign in as cashier. Open Billing and search for the number. Select Accept request, Start processing, Verify charges and Generate invoice. Confirm each step.
3. Choose Collect payment. For a full cash payment use the displayed balance. A smaller payment leaves the remaining balance open. For split payments, set the first amount, choose a second method and enter the remainder. Enter a unique reference for each electronic payment.
4. Sign in as reception. Open Billing, Ready for handover. Under Documents open the invoice and receipt. Download the text document or print to PDF. Check the UHID and confirm delivery. Clinical results have their own release and handover.
5. For a new registered patient, check the automatic registration charge first. Select the relevant existing billing visit when adding related services. Do not manually repeat a charge already posted by a department.

### 2. Show a consolidated statement

1. Sign in as pharmacist. Open Pharmacy and New sale. Choose the same UHID and the existing visit from step 1. Select External, enter a unique demo reference, choose an available medicine and a quantity from the demo prescription. Confirm.
2. Accept prescription, verify prescription and choose Reserve stock. Reservation holds available units without billing. Dispense the verified quantity to post a sale and deduct stock. Sign in as cashier to process the charge. Returned units default to quarantine. Only inspected eligible returns should be restocked.
3. As reception, open Lab workflow, New lab request. Select the same UHID and, when available, the matching billing visit. Choose an eligible direct test and submit to billing. As cashier, find the LAB request under Billing. Accept, start processing, generate the invoice, record payment and complete billing and forward.
4. Open View consolidated statement. Related records share the visit reference. The statement includes separate invoices and existing payments. A new invoice collects only its own balance. No duplicate lab payment is needed.
5. Continue collection, testing and authorization in Lab workflow. For walk-ins, reception opens Reports ready after all tests release. Accept, start, download and confirm patient handover. Doctor-ordered reports retain the internal review and portal flow.

### 3. Demonstrate combined staffing

1. Admin opens User management, selects the receptionist and edits the account.
2. Expand Accounts & Billing. Enable cashier access, review the grants and save. Sign in again as reception.
3. Use the same login for registration, collection and document handover. Restore Role defaults after the demo if separate staffing is desired.
4. Approval grants are independent. An employee cannot approve their own restricted billing request. Disable billing removes central billing access, leaving normal registration available.

### 4. Exceptions and demo setup

- Cashier can use Adjustments & recovery for holds, returns to the queue, advances, discounts, deferrals, cancellations and refunds when eligible. Accountant uses Billing → Approvals. Give a reason and accept or reject the request. Use an independent authorized account.
- Admin can release an assigned bill or prescription back to its department queue. If another tab saved newer state, refresh before retrying. Failed local storage writes require available browser storage. Preserve the original data.
- Admin → Billing → Service catalogue & pharmacy policy can enable direct demo sales. The default requires a reference for external prescriptions. No automated medicine selection or dosage is provided.
- Optional Import demo bills adds 12 synthetic account snapshots once per facility. It affects totals. Use a fresh browser profile for an isolated presentation. It does not overwrite existing bills or stock. Imported snapshots have no retrospective general ledger postings. Live lab / pharmacy examples are created through the workflows above.
- For an IPD demo, use the admissions workflow to admit, transfer and discharge a patient. Post occupancy updates the active account on demand. Simulated dates use the HMS reference day. The occupancy model charges one calendar day at a time through discharge inclusive, with no hourly proration.
- Emergency care does not wait for the ordinary billing workflow. A deferral is separate from payment. Insurance, clinical decisions, medical recommendations, charges for services not performed, commission distribution and actual financial transfers are outside this prototype.

## Implementation and verification map

| Prompt sections | Implementation |
| --- | --- |
| 1–4 | Existing operations records and lab requests feed one visit statement. Transactions use facility-specific storage and stable references. |
| 5–7 | Billing catalogue, per-user grants, Front Desk and separate cashier access. Facility selection scopes the catalogue. |
| 8–9 | Clinical posting hooks and pharmacy reservations against existing batches. Existing laboratory tasks remain authoritative. |
| 10–14 | Charge review, payment allocations, receipts, credit adjustments, approvals and independent departmental status. |
| 15–20 | Dashboard cards, queues, patient billing links, details, contextual dialogs, financial and report handovers. |
| 21–22 | Event history, retry on refresh, reassignment and optional examples. Tests also construct scenarios without writing to a user's browser. |
| 23 | Run the commands below in the frontend folder. |
| 24–25 | No new backend, gateway, insurance or payout module. See limits and file list below. |

### Verification commands

```sh
npm run lint
npm test
npm run build
node tests/accounts.mjs
node tests/billing-access.mjs
node tests/laboratory.mjs
```

Browser tests use Playwright, installed Microsoft Edge and local Vite preview. They share storage across successive logins in an isolated context. Run them after building.

### Files

- New module in `src/modules/billing/` with Accounts.jsx, Form.jsx, Overview.jsx, accounts.css, access.js, engine.js, service.js, catalog.json, examples.js and examples.json.
- Integration in App.jsx, config/navigation.js, layouts/MainLayout.jsx, modules/dashboard/Workspace.jsx, modules/users/Users.jsx, services/mockApi.js and modules/operations/{Operations.jsx,PatientDetails.jsx,engine.js,service.js,flows.js}.
- Existing laboratory integration in modules/laboratory/{access.js,context.js,Forms.jsx,workflow.js}.
- New tests in tests/accounts.test.js, tests/accounts.mjs and tests/billing-access.mjs. The operations suite adds a signed-consultation integration test.

### Boundaries and migration

- Storage extensions initialize missing fields when used. No mass reset or conversion of unlinked historical invoices. The previous billing route redirects to the counter. Eligible historical balances are adapted on load. Close shift is available from the counter for cash receipts.
- Central Billing reads live lab invoices, payments and refunds from the lab store. It delegates lab actions to that same service. Lab-specific exception, discount and refund rules remain in that workflow. It does not retroactively post those records into the general ledger.
- Registration, signed encounters, signed operations, emergency arrival, admission, bed occupancy, nursing assessment and existing diagnostic release events have posting hooks. Additional services such as ambulance, equipment or separate OT consumables require an authorized service entry. No automatic inference from a diagnosis.
- Same patient does not automatically mean same visit. Where no encounter link is available, deliberately select the matching visit. A consolidated statement is a summary of linked bills, not a replacement invoice.
- Stored role checks and browser locks are demo controls. They cannot provide server-side authorization, multi-device synchronization or durable database transactions. Preview files are demo documents only.
