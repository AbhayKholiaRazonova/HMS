# Workflow role matrix

> Updated booking policy supersedes earlier booking instructions. Only a Doctor Personal Assistant with an active assignment can hold a slot, book a new visit, schedule a follow-up or allocate a waitlisted slot for their assigned doctor. Use pa1 for Dr Arjun Menon. Reception retains registration and check-in. Existing cancellation and rescheduling rules are unchanged.

Built-in workflow roles are independent of the existing user-management grants. Custom roles do not inherit these task grants. Document uploads require reception or cashier respectively. Calendar holds require reception or call centre. Only the hospital administrator can execute automation rules.

## Patient registry · /work/3

Readers include HOSPITAL_ADMIN, RECEPTIONIST, CALL_CENTRE, DOCTOR, NURSE, SURGEON.

- Register patient · RECEPTIONIST · New → Registered
- Update contact · RECEPTIONIST · Registered → Registered
- Book appointment · RECEPTIONIST, CALL_CENTRE · Registered → Appointments
- Correct demographics · RECEPTIONIST · Registered → Registered
- Record document · RECEPTIONIST · Registered → Registered
- Request merge · RECEPTIONIST · Registered → Merge requested
- Reject merge · HOSPITAL_ADMIN · Merge requested → Registered
- Approve merge · HOSPITAL_ADMIN · Merge requested → Merged
- Guardian details · RECEPTIONIST · Registered → Registered
- Update consent · RECEPTIONIST · Registered → Registered
- Add identification · RECEPTIONIST · Registered → Registered

## Appointments · /work/4

Readers include HOSPITAL_ADMIN, RECEPTIONIST, CALL_CENTRE, DOCTOR, NURSE.

- Book appointment · RECEPTIONIST, CALL_CENTRE · New → Booked
- Add to waitlist · CALL_CENTRE · New → Waiting
- Allocate slot · CALL_CENTRE · Waiting → Booked
- Reschedule · RECEPTIONIST, CALL_CENTRE · Booked → Booked
- Cancel booking · RECEPTIONIST, CALL_CENTRE · Booked → Cancelled
- Check in · RECEPTIONIST · Booked → Checked in
- Issue token · RECEPTIONIST · Checked in → In queue
- Record vitals · NURSE · In queue → Ready
- Start consultation · DOCTOR · Ready → In consultation
- Record callback · CALL_CENTRE · Callback → Completed
- Mark no-show · RECEPTIONIST · Booked → No-show
- Call patient · RECEPTIONIST, NURSE · In queue → In queue

## OPD & EMR · /work/5

Readers include DOCTOR, SURGEON.

- Document assessment · DOCTOR · Consulting → Assessed
- Order laboratory test · DOCTOR · Assessed → Laboratory
- Order imaging · DOCTOR · Assessed → Radiology
- Sign prescription · DOCTOR · Assessed → Pharmacy
- Request admission · DOCTOR · Assessed → Admissions & beds
- Sign encounter · DOCTOR · Assessed → Signed
- Add signed addendum · DOCTOR · Signed → Signed
- Clinical history · DOCTOR · Consulting → Consulting
- Create follow-up · DOCTOR · Assessed → Assessed

## Emergency · /work/6

Readers include RECEPTIONIST, NURSE, DOCTOR, BED_MANAGER.

- Order laboratory test · DOCTOR · Assessed → Laboratory
- Order imaging · DOCTOR · Assessed → Radiology
- Sign prescription · DOCTOR · Assessed → Pharmacy
- Request admission · DOCTOR · Assessed → Admissions & beds
- Sign encounter · DOCTOR · Assessed → Signed
- Emergency arrival · RECEPTIONIST, NURSE · New → Awaiting triage
- Triage · NURSE · Awaiting triage → Triaged
- Assess emergency · DOCTOR · Triaged → Assessed
- Transfer out · DOCTOR · Assessed → Transferred
- Confirm identity · RECEPTIONIST · Triaged → Triaged

## Admissions & beds · /work/7

Readers include HOSPITAL_ADMIN, BED_MANAGER, NURSE, DOCTOR, SURGEON.

- Reserve bed · BED_MANAGER · Requested → Reserved
- Cancel reservation · BED_MANAGER · Reserved → Cancelled
- Admit · BED_MANAGER · Reserved → Admitted
- Transfer · BED_MANAGER · Admitted → Admitted
- Approve discharge · DOCTOR · Admitted → Cleared
- Complete discharge · BED_MANAGER · Cleared → Discharged
- Complete cleaning · BED_MANAGER · Cleaning → Available
- Assign housekeeping · BED_MANAGER · Cleaning → Cleaning
- Release expired hold · BED_MANAGER · Reserved → Cancelled

## Nursing · /work/8

Readers include NURSE, DOCTOR.

- Nursing assessment · NURSE · Assigned → Under care
- Record observations · NURSE · Under care → Under care
- Administer medication · NURSE · Under care → Under care
- Shift handover · NURSE · Under care → Under care
- Complete task · NURSE · Under care → Under care
- Schedule dose · NURSE · Under care → Under care

## Surgery & OT · /work/9

Readers include SURGEON, ANAESTHESIOLOGIST, OT_STAFF, DOCTOR.

- Request surgery · SURGEON · New → Requested
- Clinical clearance · SURGEON · Requested → Cleared
- Record consent · SURGEON · Cleared → Consented
- Pre-anaesthetic assessment · ANAESTHESIOLOGIST · Consented → Reviewed
- Schedule theatre · OT_STAFF · Reviewed → Scheduled
- Readiness check · OT_STAFF · Scheduled → Ready
- Time out · SURGEON · Ready → Operating
- Operative record · SURGEON · Operating → Recovery
- Recovery assessment · ANAESTHESIOLOGIST · Recovery → Stable
- Sign operation · SURGEON · Stable → Signed
- Postpone surgery · OT_STAFF · Scheduled → Reviewed
- Cancel operation · SURGEON · Reviewed → Cancelled

## Laboratory · /work/10

Readers include LAB_TECHNICIAN, LAB_VERIFIER, DOCTOR.

- Collect specimen · LAB_TECHNICIAN · Ordered → Collected
- Reject specimen · LAB_TECHNICIAN · Collected → Ordered
- Accession · LAB_TECHNICIAN · Collected → Accessioned
- Process specimen · LAB_TECHNICIAN · Accessioned → Processed
- Enter result · LAB_TECHNICIAN · Processed → Entered
- Verify result · LAB_VERIFIER · Entered → Verified
- Release report · LAB_VERIFIER · Verified → Released
- Request correction · LAB_VERIFIER · Released → Processed
- Acknowledge report · DOCTOR · Released → Acknowledged
- Request correction · LAB_VERIFIER · Acknowledged → Processed
- Import analyzer result · LAB_TECHNICIAN · Processed → Entered

## Radiology · /work/11

Readers include RADIOLOGY_TECHNICIAN, RADIOLOGIST, DOCTOR.

- Schedule scan · RADIOLOGY_TECHNICIAN · Ordered → Scheduled
- Safety screening · RADIOLOGY_TECHNICIAN · Scheduled → Screened
- Complete study · RADIOLOGY_TECHNICIAN · Screened → Acquired
- Sign report · RADIOLOGIST · Acquired → Signed
- Release report · RADIOLOGIST · Signed → Released
- Acknowledge report · DOCTOR · Released → Acknowledged
- Add report addendum · RADIOLOGIST · Released → Released
- Add report addendum · RADIOLOGIST · Acknowledged → Acknowledged

## Pharmacy · /work/12

Readers include PHARMACIST, DOCTOR.

- Dispense · PHARMACIST · Signed → Dispensed
- Dispense · PHARMACIST · Partial → Dispensed
- Return unused units · PHARMACIST · Dispensed → Returned

## Procurement · /work/13

Readers include STOREKEEPER, HOSPITAL_ADMIN, PHARMACIST, ACCOUNTANT.

- Raise requisition · STOREKEEPER · New → Requested
- Approve purchase · HOSPITAL_ADMIN · Requested → Approved
- Issue purchase order · STOREKEEPER · Approved → Ordered
- Receive stock · STOREKEEPER · Ordered → Received
- Reject purchase · HOSPITAL_ADMIN · Requested → Rejected
- Quarantine batch · STOREKEEPER · New → Quarantined
- Release batch · HOSPITAL_ADMIN · Quarantined → Available
- Transfer stock · STOREKEEPER · New → Transferred
- Receive supplies · STOREKEEPER · New → Received

## Billing · /work/14

Readers include CASHIER, ACCOUNTANT.

- Apply deposit · CASHIER · Unbilled → Unbilled
- Generate invoice · CASHIER · Unbilled → Invoiced
- Collect payment · CASHIER · Invoiced → Paid
- Collect payment · CASHIER · Part paid → Paid
- Request refund · CASHIER · Paid → Refund requested
- Approve refund · ACCOUNTANT · Refund requested → Refunded
- Reject refund · ACCOUNTANT · Refund requested → Paid
- Request discount · CASHIER · Unbilled → Discount pending
- Approve discount · ACCOUNTANT · Discount pending → Unbilled
- Reject discount · ACCOUNTANT · Discount pending → Unbilled
- Close shift · CASHIER · New → Shift closed

## Insurance · /work/15

Readers include ACCOUNTANT, CASHIER.

- Verify policy · CASHIER · New → Verified
- Check eligibility · CASHIER · Verified → Eligible
- Request authorization · CASHIER · Eligible → Pending
- Authorize · ACCOUNTANT · Pending → Authorized
- Prepare claim · CASHIER · Authorized → Draft
- Submit claim · CASHIER · Draft → Submitted
- Deny · ACCOUNTANT · Submitted → Denied
- Appeal · CASHIER · Denied → Submitted
- Approve claim · ACCOUNTANT · Submitted → Approved
- Settle claim · ACCOUNTANT · Approved → Settled
- Deny authorization · ACCOUNTANT · Pending → Rejected
- Record TPA query · CASHIER · Submitted → Query received
- Respond to query · CASHIER · Query received → Submitted

## Finance · /work/16

Readers include ACCOUNTANT, AUDITOR, HOSPITAL_ADMIN.

- Reconcile · ACCOUNTANT · Posted → Reconciled
- Pay vendor · ACCOUNTANT · Payable → Posted
- Submit close · ACCOUNTANT · New → Pending close
- Close period · HOSPITAL_ADMIN · Pending close → Closed
- Request reopening · ACCOUNTANT · Closed → Reopen requested
- Reopen period · HOSPITAL_ADMIN · Reopen requested → Reopened
- Create journal · ACCOUNTANT · New → Draft
- Approve journal · HOSPITAL_ADMIN · Draft → Posted
- Request reversal · ACCOUNTANT · Reconciled → Reversal pending
- Approve reversal · HOSPITAL_ADMIN · Reversal pending → Reversed
- Add account · ACCOUNTANT · New → Active

## Settlement · /work/17

Readers include ACCOUNTANT, HOSPITAL_ADMIN.

- Approve contract · HOSPITAL_ADMIN · Contract → Approved
- Calculate fees · ACCOUNTANT · Approved → Calculated
- Compliance check · ACCOUNTANT · Calculated → Compliant
- Finance approval · ACCOUNTANT · Compliant → Reviewed
- Second approval · HOSPITAL_ADMIN · Reviewed → Payable
- Simulate payout · ACCOUNTANT · Payable → Paid
- Issue statement · ACCOUNTANT · Paid → Statement issued
- Record compliance exception · HOSPITAL_ADMIN, ACCOUNTANT · Contract → Exception
- Resolve exception · HOSPITAL_ADMIN · Exception → Contract

## Patient portal · /work/18

Readers include PATIENT, CAREGIVER.

- Request callback · PATIENT, CAREGIVER · New → Requested
- Change communication preference · PATIENT · New → Updated

## Reports · /work/19

Readers include HOSPITAL_ADMIN, ACCOUNTANT, AUDITOR.

- Review report · HOSPITAL_ADMIN, ACCOUNTANT · New → Reviewed

## AI assistant · /work/20

Readers include HOSPITAL_ADMIN.

- Review summary · HOSPITAL_ADMIN · New → Reviewed

## Administration · /work/21

Readers include HOSPITAL_ADMIN, SYSTEM_ADMIN, AUDITOR.

- Add department · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Active
- Add provider schedule · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Scheduled
- Add vendor · HOSPITAL_ADMIN · New → Active
- Change service price · HOSPITAL_ADMIN · New → Active
- Block provider time · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Blocked
- Review access · HOSPITAL_ADMIN, SYSTEM_ADMIN, AUDITOR · New → Reviewed
- Update reservation policy · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Active
- Log backup evidence · SYSTEM_ADMIN · New → Recorded
- Verify recovery · SYSTEM_ADMIN · Recorded → Verified
- Open downtime · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Downtime
- Restore service · HOSPITAL_ADMIN, SYSTEM_ADMIN · Downtime → Restored
- Repeat weekly schedule · HOSPITAL_ADMIN, SYSTEM_ADMIN · New → Scheduled

## Meeting changes

Hospital Administrator controls Doctor Management, provider hours, capacity, leave, user linking, PA assignment, booking changes and the Revenue page. Front desk can search registered patients, register, book across providers in the active facility, reschedule, cancel, check in and issue tokens. Call centre supports assisted booking. DOCTOR_PA can register, hold, book, reschedule and cancel for one assigned doctor. The PA receives limited demographic and appointment fields. Doctor can start a ready consultation and request follow-up. Doctor booking changes are rejected by the workflow service. Website is a historical source only.


PA access requires an active assignment for the facility reference day. Paused, expired and future assignments grant no provider schedule or operational patient list. Administrators can set assignment dates, pause and reassign in User Management. Doctor and booking CSV exports in the new views are limited to the hospital administrator.
