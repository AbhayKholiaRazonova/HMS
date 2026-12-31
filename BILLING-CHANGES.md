# Billing counter implementation report

## Presentation walkthrough

Use one facility and browser profile with synthetic records. As admin, open Billing → Service catalogue & pharmacy policy → Import Riya treatment. The one-time import creates a synthetic registration, completed appointment, linked admission, settled OPD invoice, receipt and provisional inpatient charges. It leaves live beds and stock unchanged.

As cashier, search UH-DEMO-RIYA and choose the incoming inpatient account. The visit summary includes the paid OPD invoice. Compare ₹35,400 gross, ₹1,000 discount, ₹34,400 net, ₹1,200 paid and ₹33,200 due. Accept the request, start processing, verify charges, generate the invoice and collect the outstanding amount. For a partial payment, collect ₹10,000 and then ₹23,200. Review both receipts. Reception can open Ready for handover and confirm delivery. For a live admission, the doctor approves discharge and the bed manager finalizes ward charges before financial clearance. An administrator can record a reason and authorization reference to permit clinical discharge with an open balance.

## Changes

- The legacy billing route redirects to the counter. The operations save layer rejects direct legacy billing actions. Historical records with supported statuses are adapted in memory. No source files or saved accounts were deleted.
- Added src/modules/billing/ledger.js for the unified view of operations and laboratory transactions and src/modules/billing/treatment.js for encounter grouping, clearance and the synthetic case. Operations and laboratory continue to persist separately per facility using browser storage.
- Updated billing Accounts.jsx, Overview.jsx, Form.jsx, engine.js, catalog.json and service.js for counter queues, catalogue, receipt and shift actions, failed payments, medicine master editing, reservation, dispensing, disputes and returns.
- Updated operations Booking.jsx, Context.jsx, Operations.jsx, advanced.js, engine.js, flows.js and service.js for desk booking, doctor tariffs, admission linkage, ward and visit posting, discharge review, notifications, procurement and supplier receipts. Updated laboratory/workflow.js and dashboard/Workspace.jsx for inpatient routing and role summaries.
- Updated BILLING-DEMO.md and tests/accounts.mjs, billing-access.mjs, accounts.test.js, meeting.test.js, operations.test.js and laboratory.test.js.
- Monetary calculations use paise for counter entries. Quantity times captured unit rate plus line tax, less approved reductions and credits, gives net charges. Receipts and settled amounts reduce the remaining balance. A failed attempt creates an audit entry without a receipt. Ward expenses originate with ward staff. Cashier actions use existing per-user grants. Pharmacy handles medicine disputes and stock.

## Validation and boundaries

Production build and lint passed. All 73 Node tests passed. Browser checks covered billing, pharmacy, account grants, mobile layout and laboratory roles. The older meeting.mjs suite timed out on its patient-visit selector. A targeted check using registry-card passed for the patient detail link and a reception booking through to its incoming charge.

The Riya case demonstrates financial history. Imported line items do not reconstruct clinical reports, stock movements or supplier deliveries. The full set of 18 separate cross-module fixtures and all 15 browser journeys are not verified. Laboratory orders retain their own payment and document lifecycle. Consolidation summarizes linked documents. Separate department sign-offs, generalized charge disputes, complete notification coverage, full tariff and surgery-package configuration, and migration of every historical exception remain incomplete.

No deployment or push. No backend, real money movement, new insurance adjudication, commission calculation, doctor payout or full accounting integration.
