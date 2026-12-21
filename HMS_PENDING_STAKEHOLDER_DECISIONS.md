# Decisions for the next meeting

> Updated booking policy supersedes earlier booking instructions. Only a Doctor Personal Assistant with an active assignment can hold a slot, book a new visit, schedule a follow-up or allocate a waitlisted slot for their assigned doctor. Use pa1 for Dr Arjun Menon. Reception retains registration and check-in. Existing cancellation and rescheduling rules are unchanged.

These are temporary demo defaults pending confirmation.

1. Each PA has one doctor at a time. Several PAs may reference the same doctor.
2. An administrator owns schedule configuration. A PA can inspect the schedule and book time.
3. Duration mode uses a fixed interval with a per-session ceiling. Capacity mode divides the session into whole minutes.
4. An administrator reviews leave and affected visits. Existing visits require explicit follow-up.
5. Walk-ins and phone bookings share capacity.
6. Admin, reception, call centre and assigned PA can cancel or reschedule within scope. Physicians recommend follow-up. Confirm the call-centre exception.
7. PA access is limited to registration and appointment context. Broader clinical access is excluded.
8. Standalone registration assigns a permanent UHID when saved. The combined wizard persists the UHID only after booking succeeds.

## Future channels

The website and chatbot are future adapters. Use the same facility, profile, availability, matching and booking checks. Confirm patient identity, consent, cancellation policy, language, handoff to staff and accessible alternatives before publishing. Replace local slot checks with server transactions and idempotent booking references. No external delivery or autonomous clinical decisions are enabled.
