# Guided walkthrough

> Updated booking policy supersedes earlier booking instructions. Only a Doctor Personal Assistant with an active assignment can hold a slot, book a new visit, schedule a follow-up or allocate a waitlisted slot for their assigned doctor. Use pa1 for Dr Arjun Menon. Reception retains registration and check-in. Existing cancellation and rescheduling rules are unchanged.

From frontend run npm ci and npm run dev. Open the printed URL. Select Demo accounts or enter a username below. The initial password is Demo@123 and the simulated MFA code is 123456 when prompted. Choose Meridian Hospital in Bengaluru. Keep the same browser profile and log out before changing roles. Open Workspaces and choose a card. Use Review and Confirm to commit each action.

## A · OPD

As reception register a fictional patient, then book Dr Arjun Menon. Use a unique time. For a visit visible to the existing patient login, use the seeded UH-2041 appointment instead. To link a new registration, sign in as admin, open its registry card, select Create linked patient login and enter the matching full name and mobile. Check in and issue a token. Switch to nurse for vitals. As doctor open Appointments, start consultation and open OPD. Document the assessment, order lab and imaging, sign a prescription for ten units and sign the encounter. Create orders before signing.

## B and C · Emergency and admission

As reception register an emergency arrival with a temporary name. Nurse records triage. Doctor assesses, requests admission and records a summary. No payment step is required. Bedmanager reserves an available bed, admits and assigns nursing. Nurse opens the assignment and records an assessment, observations, a scheduled dose and then administration at the identical timestamp against a signed prescription and handover. Bedmanager transfers the patient. Doctor approves discharge. Bedmanager completes discharge, then opens the cleaning records to release each bed.

## D · Surgery

Surgeon selects an assigned patient, requests surgery, clears and records consent. Anaesthesia enters the pre-operative assessment. Otstaff schedules and performs readiness checks. Surgeon completes time-out and the operative note. Anaesthesia records recovery. Surgeon signs, generating a charge.

## E · Diagnostics

Lab collects, optionally rejects and recollects, accessions, processes and records results. Labverifier verifies and releases. Request correction and repeat result entry and review to create another version. Imaging schedules, screens and completes the study. Radiologist signs then releases. Doctor can acknowledge released reports.

## F · Stock and receipts

Pharmacist dispenses six units from RX-401. Storekeeper raises a requisition for ten. Admin approves. Storekeeper issues an order and receives into RX-401 with expiry 2027-09-30. Pharmacist supplies four remaining units. Cashier opens the unbilled card. For only the consultation, lab, imaging and ten units the amount is ₹3,600. Apply ₹1,000 deposit and generate the invoice. Collect ₹2,600 or use the claim path before full payment.

## G and H · Claims and finance

Cashier verifies a policy, checks eligibility and requests authorization. Accountant authorizes. Cashier selects an outstanding invoice and submits. Accountant may deny, cashier appeals, accountant approves and settles within the balance. Collect any remainder separately. Accountant handles vendor payments and reconciles journal cards. Submit close after all pending items are cleared. Admin closes the period. Accountant requests reopening and admin approves.

## I · Professional settlement

Admin approves the sample fixed contract. Accountant selects the signed consultation for Dr Arjun Menon, calculates fees and completes compliance and finance review. Admin supplies independent approval. Accountant simulates payout. No referral or sales incentives are used.

## J and K · Insights and administration

Admin opens AI assistant and asks “Show bed occupancy”. Compare with the bed board, review and export JSON. In Administration add a department then configure a provider session. Book that exact time as reception. Admin can assign existing roles under User management. Sysadmin edits permitted custom grants. Review the operational audit separately from security logs.

## L · Portal

Patient opens My records and checks authorized releases and receipts. Request a callback. Callcentre can respond in Appointments. Caregiver selects a permitted dependent. A request for a different UHID is rejected by the service. Use admin → Workspaces → Administration → Reset Demo Data only when ready to discard this facility's workflow changes.

## Additional scenarios

- Open Appointments as reception. Pick a doctor and a day or week, select an available time, then complete the booking within five minutes. Drag a booked slot onto an open time and supply a reason. Cancellation promotes the oldest matching waitlist request. Admin can configure recurring sessions and provider blocks in Administration.
- Open a patient as reception or a claim as cashier. Choose a document type and upload a fictional TXT, PNG, JPG or PDF under 250 KB. Upload the same name again, then download and archive a version. Local browser quota applies.
- Enter observations as four slash-separated numbers in systolic, diastolic, pulse and oxygen saturation order. Complete the displayed checklist before signing, screening, discharge or medication administration. These checks validate form structure only.
- In Finance select trial balance, profit and loss, balance sheet, cash flow, department totals, outstanding balances, accounts or ledger. Filter and export CSV. Accountant proposes a balanced entry. Admin independently approves. After reconciliation accountant may request reversal and admin may approve it.
- In Reports save a filtered view with a daily or weekly preference. In AI assistant select a rule. Run a preview, queue notices or simulate a failure, then retry or cancel. The daily management rule includes scheduled views when manually run. No background delivery occurs.
- In Procurement transfer a theatre item and compare location balances. In Surgery select an implant batch on the operative note. Its theatre quantity decreases. In Nursing use the dose slot from the scheduled task when recording administration.

## Meeting walkthrough

Start as admin, select Meridian Hospital and open the patient flow cards. Incoming means distinct patients with confirmed or booked visits in the selected period. Urgent means distinct patients with active high or critical emergency records. A person may be in both groups. Revenue is available in the sidebar.

Open Doctor Management. Choose Add doctor, enter registration and qualification, set weekdays, hours and capacity, save, then create the linked login. Use Assign new PA or edit a PA under User Management. Existing assistant usernames are pa1 through pa5 with the initial demo password Demo@123. Sign out and use pa1 for Dr Arjun Menon. Select Book appointment, choose a doctor and time, search for a patient and confirm. As reception try phone or walk-in booking. As doctor inspect the queue and recommend follow-up from an assessed encounter. Back in Booking Management open Follow-up requested to schedule. Admission requests go to the separate bed workspace.


In Doctor Management set Monday to 12:00–15:00 with Capacity 20 and copy to Wednesday. Change Wednesday capacity to 15. Preview the two dates and compare 12:09 with 12:12. Save and check the appointment calendar. Open User Management to inspect the PA assignment dates. Use pa1 to demonstrate a scoped follow-up and contact method, then reception to demonstrate walk-in check-in.
