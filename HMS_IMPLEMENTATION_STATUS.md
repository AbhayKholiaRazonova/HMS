# Implementation checklist

> Updated booking policy supersedes earlier booking instructions. Only a Doctor Personal Assistant with an active assignment can hold a slot, book a new visit, schedule a follow-up or allocate a waitlisted slot for their assigned doctor. Use pa1 for Dr Arjun Menon. Reception retains registration and check-in. Existing cancellation and rescheduling rules are unchanged.

01 and 02 include mock authentication, administration, role dashboards and a doctor schedule. The sidebar now links to operational workspaces. Historical dashboard drill-downs remain read-only.

## 03 — PATIENT REGISTRATION & MANAGEMENT

In Progress · /work/3

Versioned document files, identity matching, patient login linkage, consent and guardian forms. See the workflow role matrix for available transitions.

Verification coverage · Registration and duplicate test. Additional validations and full responsive acceptance remain open.

Remaining scope · Merge of identities already linked to financial or clinical records is intentionally blocked. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Patient management dashboard
- Patient list
- Global patient search
- New patient registration
- Patient profile
- Edit patient demographics
- Patient medical history
- Patient documents
- Guardian and caregiver management
- Patient consent management
- Insurance details
- Duplicate patient review
- Merge request
- Merge approval queue
- Demographic correction history
- Patient status management

## 04 — APPOINTMENT & CALL CENTRE

In Progress · /work/4

Day, week and month calendars, provider and department filters, five-minute holds, drag to reschedule, waiting-list promotion and provider blocks. See the workflow role matrix for available transitions.

Verification coverage · Booking, collision, token and check-in. Additional validations and full responsive acceptance remain open.

Remaining scope · Calendar bookings cover operational records. Historical dashboard records remain read-only. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Appointment dashboard
- Appointment calendar
- Appointment list
- New appointment
- Doctor availability
- Doctor schedule
- Call centre booking
- Callback worklist
- Waitlist
- Check-in counter
- Queue management
- Token display
- Appointment details
- Reschedule dialog
- Cancellation dialog
- Reminder history

## 05 — OPD & ELECTRONIC MEDICAL RECORD

In Progress · /work/5

Related records, vital trends and signed amendments. See the workflow role matrix for available transitions.

Verification coverage · Signing and addendum. Additional validations and full responsive acceptance remain open.

Remaining scope · Speciality-specific order sets and detailed longitudinal version comparison. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- OPD dashboard
- Doctor worklist
- Patient consultation queue
- Active consultation workspace
- Patient clinical history
- Vitals entry
- Allergy management
- Clinical assessment
- Diagnosis entry
- Care plan
- Lab order creation
- Imaging order creation
- E-prescription
- Referral note
- Follow-up scheduling
- Encounter summary
- Signed encounter viewer
- Clinical addendum

## 06 — EMERGENCY & TRIAGE

In Progress · /work/6

Identity confirmation and triage timestamps. See the workflow role matrix for available transitions.

Verification coverage · Triage to referral. Additional validations and full responsive acceptance remain open.

Remaining scope · Anonymous case merge into an existing UHID and complete escalation timers. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Emergency dashboard
- Emergency registration
- Emergency triage board
- Triage assessment
- Emergency patient details
- Emergency encounter
- Observation chart
- Emergency orders
- Escalation alerts
- Emergency transfer
- Disposition
- Emergency activity history

## 07 — ADMISSION & BED MANAGEMENT

In Progress · /work/7

Reservation deadline, explicit expired hold release, transfer and housekeeping assignments. See the workflow role matrix for available transitions.

Verification coverage · Reserve, admit, transfer and cleaning. Additional validations and full responsive acceptance remain open.

Remaining scope · Automatic background expiry and isolation eligibility checks. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Admission dashboard
- Admission request list
- New admission
- Admission details
- Bed availability board
- Ward management
- Room management
- Bed reservation
- Bed assignment
- Patient transfer
- Ward census
- Discharge request
- Discharge checklist
- Discharge summary
- Housekeeping board
- Bed occupancy history

## 08 — NURSING & WARD MANAGEMENT

In Progress · /work/8

Observation trends, signed prescription linkage, duplicate dose controls and checklists. See the workflow role matrix for available transitions.

Verification coverage · Assessment only. Additional validations and full responsive acceptance remain open.

Remaining scope · Full medication chart and formal shift sign-off. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Nursing dashboard
- Assigned patients
- Ward census
- Nursing assessment
- Vitals monitoring
- Nursing notes
- Medication administration record
- Nursing task board
- Intake/output chart
- Observation records
- Escalation requests
- Shift handover
- Discharge preparation

## 09 — SURGERY, OT & ANAESTHESIA

In Progress · /work/9

Operating room duration and overlap validation, consent, readiness checks and implant consumption. See the workflow role matrix for available transitions.

Verification coverage · Surgery through sign-off. Additional validations and full responsive acceptance remain open.

Remaining scope · Full anaesthesia chart and consumables reconciliation. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- OT dashboard
- Surgery requests
- Surgery calendar
- Theatre availability
- Surgery case details
- Pre-operative assessment
- Clinical clearance
- Consent management
- Pre-anaesthesia assessment
- OT readiness
- Surgical safety checklist
- Time-out verification
- Intra-operative record
- Anaesthesia record
- Implant and consumable tracking
- Surgical specimen tracking
- Recovery monitoring
- Post-operative summary
- Surgery cancellation
- Surgery rescheduling
- Case closure

## 10 — LABORATORY MANAGEMENT (LIS)

In Progress · /work/10

Seeded analyzer import, verification separation, corrected releases and critical deadlines. See the workflow role matrix for available transitions.

Verification coverage · Recollection, release and correction. Additional validations and full responsive acceptance remain open.

Remaining scope · Analyzer mapping editor and escalation delivery. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Laboratory dashboard
- Incoming lab orders
- Lab order details
- Sample collection
- Specimen label preview
- Accessioning
- Processing worklist
- Analyzer mock results
- Result entry
- Result verification
- Report release
- Report preview
- Critical result alerts
- Specimen rejection
- Recollection queue
- Corrected reports
- Test catalogue
- Lab turnaround reports

## 11 — RADIOLOGY & IMAGING

In Progress · /work/11

Safety screening and signed report addenda. See the workflow role matrix for available transitions.

Verification coverage · Screening to release. Additional validations and full responsive acceptance remain open.

Remaining scope · Interactive PACS study viewer and DICOM metadata browser. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Radiology dashboard
- Imaging order list
- Imaging order details
- Modality calendar
- Scheduling
- Patient preparation
- Safety screening
- Technician worklist
- Image acquisition
- Imaging study details
- Representative image viewer
- Radiologist reporting workspace
- Report signature
- Report release
- Critical findings
- Repeat study requests
- Report correction history

## 12 — PHARMACY MANAGEMENT

In Progress · /work/12

Batch choices sorted by expiry, partial supplies and unused item quarantine. See the workflow role matrix for available transitions.

Verification coverage · Partial supply and remaining stock. Additional validations and full responsive acceptance remain open.

Remaining scope · Multi-batch return credit notes. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Pharmacy dashboard
- Prescription queue
- Prescription details
- Medicine search
- Dispensing workspace
- Batch selection
- Partial dispensing
- Clinical clarification
- Substitution request
- Approved substitution
- Pharmacy sales
- Medicine returns
- Counselling record
- Expiry alerts
- Recall alerts
- Dispensing history

## 13 — INVENTORY & PROCUREMENT

In Progress · /work/13

Location balances, receipts, transfers and theatre usage. See the workflow role matrix for available transitions.

Verification coverage · Requisition through receiving. Additional validations and full responsive acceptance remain open.

Remaining scope · Vendor invoice three-way matching. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Inventory dashboard
- Item master
- Item categories
- Stock list
- Department stock
- Batch management
- Expiry alerts
- Low-stock alerts
- Vendor management
- Purchase requisitions
- Approval queue
- Purchase orders
- Goods Receipt Note
- Stock transfers
- Stock adjustments
- Stocktake
- Wastage
- Recalls
- Stock ledger
- Inventory valuation

## 14 — BILLING & PAYMENTS

In Progress · /work/14

Discount approval, shift variance, individual receipt reprints and ledger postings. See the workflow role matrix for available transitions.

Verification coverage · Deposit, journal and collection. Additional validations and full responsive acceptance remain open.

Remaining scope · GST configuration and issued credit notes. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Billing dashboard
- Patient billing account
- Tariff catalogue
- Package catalogue
- Estimate creation
- Service charges
- Draft invoice
- Issued invoice
- Deposit collection
- Payment collection
- Split payment
- Receipt preview
- Discount approval
- Credit notes
- Refund requests
- Refund approvals
- Cashier reconciliation
- Discharge settlement
- Outstanding payments
- Billing history

## 15 — INSURANCE & TPA CLAIMS

In Progress · /work/15

Versioned claim evidence, payer queries and settlement balances. See the workflow role matrix for available transitions.

Verification coverage · Denial, appeal and settlement. Additional validations and full responsive acceptance remain open.

Remaining scope · TPA turnaround dashboards and attachment exchange. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Insurance dashboard
- Payer master
- TPA master
- Patient policy details
- Eligibility verification
- Preauthorization requests
- Preauthorization details
- Claim creation
- Claim documents
- Claim tracking
- Denial management
- Appeal management
- Settlement details
- Receivable aging
- Claim reconciliation

## 16 — FINANCE & ACCOUNTING

In Progress · /work/16

Account catalog, manual balanced journals, independent reversal approval and financial statements with filters and CSV. See the workflow role matrix for available transitions.

Verification coverage · Balanced entries and close guard. Additional validations and full responsive acceptance remain open.

Remaining scope · Period-specific account locks and detailed aging buckets. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Finance dashboard
- Chart of accounts
- General ledger
- Journal entries
- Accounts payable
- Accounts receivable
- Cost centres
- Vendor invoices
- Cash accounts
- Bank accounts
- UPI reconciliation
- Bank reconciliation
- Trial balance
- Profit and loss
- Balance sheet
- Cash flow
- Tax configuration
- Financial period management
- Period closing
- Fixed asset interface
- Financial audit export

## 17 — CLINICIAN PROFESSIONAL REMUNERATION & SETTLEMENT

In Progress · /work/17

Compliance exception resolution and statement issuance. See the workflow role matrix for available transitions.

Verification coverage · Contract calculation and approvals. Additional validations and full responsive acceptance remain open.

Remaining scope · Multi-provider settlement batches and statutory calculations. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Remuneration dashboard
- Clinician contracts
- Contract details
- Rate cards
- Eligible service records
- Settlement calculation
- Settlement preview
- Compliance exceptions
- Finance review
- Second approval queue
- Clinician earnings dashboard
- Monthly statements
- Payable batches
- Payment history
- Dispute management
- Settlement correction history

## 18 — PATIENT PORTAL & COMMUNICATION

In Progress · /work/18

Communication preferences, callback response, linked accounts and payment receipts. See the workflow role matrix for available transitions.

Verification coverage · Receipt and forbidden dependent. Additional validations and full responsive acceptance remain open.

Remaining scope · Fine-grained caregiver consent administration and delivery adapters. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Patient dashboard
- My profile
- My appointments
- Book appointment
- Reschedule appointment
- Cancel appointment
- My medical history
- My released lab reports
- My released imaging reports
- My prescriptions
- My bills
- Payment history
- Follow-up reminders
- Notifications
- My documents
- Consent management
- Communication preferences

## 19 — REPORTS & ANALYTICS

In Progress · /work/19

Status filters, named report views, schedules, local review history and reviewed exports. See the workflow role matrix for available transitions.

Verification coverage · No dedicated browser check. Additional validations and full responsive acceptance remain open.

Remaining scope · Arbitrary custom formulas and background scheduled delivery. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- Reports dashboard
- Report catalogue
- Report builder
- Report details
- Saved reports
- Scheduled reports
- Export preview
- Metric definitions
- Report history
- Drill-down views

## 20 — AI ASSISTANT & AUTOMATION

In Progress · /work/20

Seven bounded rules, dry runs, previews, enable and disable, queued in-app notices, run history, cancellation, failure simulation and retry. See the workflow role matrix for available transitions.

Verification coverage · Bed occupancy browser check. Additional validations and full responsive acceptance remain open.

Remaining scope · Free-form language parsing and unattended execution are outside the local simulation. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

- AI assistant chat
- Suggested questions
- Generated report preview
- Data source details
- AI report review
- Saved prompts
- Conversation history
- Automation rules
- Automation queue
- Automation run history
- Failure logs
- AI audit history

## 21 — ADMINISTRATION, CONFIGURATION & AUDIT

In Progress · /work/21

Weekly schedules, provider blocks, reservation policy, backup evidence, access reviews and downtime log. See the workflow role matrix for available transitions.

Verification coverage · Department persistence and access denial. Additional validations and full responsive acceptance remain open.

Remaining scope · Backup restore sandbox and service health integrations. The inventory below lists requested scope. Items beyond the verified workflows require further acceptance testing.

Requested scope

### Organization

- Hospital profile
- Facility management
- Locations
- Hospital contact information
- Branding
- Operating hours

### Department and speciality

- Department master
- Speciality master
- Department hierarchy
- Facility assignments
- Active/inactive status

### Infrastructure

- Ward management
- Room management
- Bed management
- OT room management
- Modality room management
- Equipment master

### Workforce

- Staff directory
- Doctor master
- Provider management
- Department assignments
- Staff schedules
- Shift rosters
- Leave configuration
- Doctor availability

### User management

Reuse and extend Module 1.

- User list
- Create user
- Edit user
- Activate/deactivate user
- Role assignment
- Facility assignment
- Department assignment
- Permission management
- Access review
- Session management
- Password reset simulation

### Clinical masters

- Diagnosis catalogue
- Procedure catalogue
- Lab test catalogue
- Lab parameters
- Imaging catalogue
- Clinical templates
- Nursing task templates
- Consent templates

### Pharmacy masters

- Medicine master
- Categories
- Strengths
- Units
- Routes
- Batch configuration
- Storage requirements

### Finance masters

- Tariffs
- Packages
- Tax configuration
- Payment methods
- Payer configuration
- Cost centres
- Account mappings
- Discount limits
- Refund approval limits

### Policies

- Consent policies
- Access policies
- Approval rules
- Escalation rules
- Retention configuration
- Reservation expiry
- Appointment cancellation rules
- Clinical document versioning
- Communication policies

### Communication

- Templates
- Languages
- Notification channels
- Reminder configuration
- Delivery preferences

### Integration settings

Provide simulated configuration screens for:

- ABDM
- ABHA
- HFR
- HPR
- Laboratory analyzers
- LIS
- RIS
- PACS
- DICOM
- Payment gateway
- UPI
- Insurance and TPA
- ERP
- Payroll interface
- SSO
- Bedside devices
- SMS
- Email
- Voice
- Business intelligence

Each integration should display:

- Integration name
- Type
- Enabled status
- Simulated connection status
- Last successful sync
- Last failure
- Configuration summary
- Test connection simulation
- Error history

Do not store real credentials or call real integrations.

### Audit

- Audit dashboard
- User activity logs
- Record access history
- Clinical change history
- Financial change history
- Permission changes
- Role preview history
- Export history
- Login history
- Failed access attempts
- Consent history
- Compliance exceptions

### System

- System health
- Application version
- Simulated uptime
- Backup status
- Backup history
- Restore evidence
- Downtime records
- Integration health
- Demo data reset
- Synthetic data export

## Client meeting changes

See HMS_MEETING_FEEDBACK_STATUS.md for updated dashboard, provider, scheduling, booking, role and test coverage. The older audit describes the pre-meeting baseline. The workflow and permission documents include the newer paths.


The meeting update adds a weekly schedule editor, doctor and booking analytics, scoped appointment filters, CSV export, effective PA assignments, duplicate review and sidebar preview. See HMS_MEETING_FEEDBACK_STATUS.md for test coverage and remaining limitations.
