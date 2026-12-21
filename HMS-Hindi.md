# Hospital Management System · Hindi demo


## 01 · Shuruaat

### 1. Login kaise karein

**Login · pa1**

Pehli baar appointment seekhne ke liye pa1 aur Demo@123 se Sign in karein. Demo accounts se bhi role chun sakte hain. Har step par upar us role ka username hai.

Is guide mein sirf synthetic records hain. Real patient details enter na karein. Role badalne ke liye Log out karke usi browser mein phir login karein.

![Login kaise karein](tour/login.jpg)

### 2. Hospital branch kaise chunein

**Login · admin**

Admin login par OTP maange toh 123456 daalein. Select facility ka matlab hai aaj kis hospital branch mein kaam karna hai. Meridian Hospital · Bengaluru chunein.

Ek hi facility assigned hai toh ye screen skip ho sakti hai. Doctor aur patient dhoondhte waqt branch check karein.

![Hospital branch kaise chunein](tour/facility.jpg)

### 3. Dashboard mein kya dekhein

**Login · admin**

Total patients se patient cards khulte hain. Incoming se confirmed arrivals aur Urgent se active high-priority cases dekhein. Card par View dabakar details padhein.

Ek patient dono lists mein ho sakta hai. Counts ko jodkar total na nikalein. Demo ka working day 18 Dec 2026 hai.

![Dashboard mein kya dekhein](tour/dashboard.jpg)

### 4. Doctor kab aate hain

**Login · admin**

Doctor Availability → View all kholein. Weekly consultation hours mein working days, timing aur breaks dekhein. Next slot selected day ki pehli khaali jagah hai.

Weekly shift aur bookable slot alag hain. Leave, blocks aur pehle se booked slots check karein.

![Doctor kab aate hain](tour/hours.jpg)

### 5. Doctor aur schedule set karein

**Login · admin**

Doctor Management → Add doctor. Naam, qualification, registration, department, speciality aur fees bharein. Consultation hours mein har din ka start, end, break aur maximum patients set karke Save doctor karein.

Capacity mode mein 3 ghante aur 20 patients par bina break ke 9 minute ka interval banega. Duration mode mein minutes per visit set karein. Profile se Create doctor login kholein.

![Doctor aur schedule set karein](tour/doctors.jpg)

### 6. Doctor ko PA assign karein

**Login · admin**

User Management mein Doctor Personal Assistant account banayein ya edit karein. Linked doctor, facility, department, assignment dates aur Active status check karke save karein.

Ek PA ek waqt mein ek doctor ke liye booking karta hai. Demo mein pa1 Dr Arjun Menon ke liye hai. Doctor aur PA ke logins alag hain.

![Doctor ko PA assign karein](tour/administration-users.jpg)


## 02 · Appointment karke dekhein

### 7. PA dashboard

**Login · pa1**

Assigned doctor ka naam aur consultation hours check karein. Book appointment par click karein. Agar pehle se follow-up karna hai toh Book follow-up chunein.

Admin, doctor aur reception ko new booking ka button nahi milta. Demo appointment ke liye ab pa1 hi use karein.

![PA dashboard](tour/pa.jpg)

### 8. Doctor aur date

**Login · pa1**

Meridian Hospital mein Dr Arjun Menon ka card chunein. Is demo mein 18 Dec 2026 select tha. Open slots aur fee check karke Continue dabayein.

Doctor ka naam confirm karein. Agar slots nahi hain toh unka agla working day chunein.

![Doctor aur date](tour/choose.jpg)

### 9. Time aur visit type

**Login · pa1**

11:15 ka available slot aur New visit chuna. Continue par slot kuch der ke liye hold hota hai. Booking abhi confirm nahi hui.

Aapke browser mein 11:15 booked ho toh doosra open time lein. New visit existing patient ka bhi ho sakta hai.

![Time aur visit type](tour/slot.jpg)

### 10. Existing patient chunein

**Login · pa1**

Mira Anand search karein ya UH-2041 daalein. Naam aur number milakar patient card select karein. Contact method aur optional reason check karke Continue karein.

Humne isi patient ko select kiya. Naya UHID banane ki zaroorat nahi padi.

![Existing patient chunein](tour/patient.jpg)

### 11. Confirm karne se pehle

**Login · pa1**

Patient, doctor, hospital, date, time, fee aur visit type padhein. Galti ho toh Back karein. Sab sahi ho toh Confirm booking ek baar dabayein.

Demo mein consultation fee ₹600 hai. Appointment confirm hone ka matlab payment receive hona nahi hai.

![Confirm karne se pehle](tour/review.jpg)

### 12. Booking confirm ho gayi

**Login · pa1**

Appointment confirmed screen par M4-90009 mila. Patient UH-2041, Dr Arjun Menon, 18 Dec 2026, 11:15 AM. View appointment se record kholein ya Print confirmation se slip nikalein.

Ye isolated browser mein ki gayi demo booking hai. Aapke browser mein ID alag ho sakti hai. Real appointment, SMS ya payment nahi hua.

![Booking confirm ho gayi](tour/receipt.jpg)

### 13. Booking dobara kaise milegi

**Login · pa1**

Booking Management mein appointment reference search karein. Card kholkar time, doctor, channel aur status check karein. Zaroorat par authorized role Reschedule ya Cancel booking use kare.

Change se pehle patient aur slot verify karein. Reason dekar Review → Confirm karein. Purani entry history mein rahegi.

![Booking dobara kaise milegi](tour/detail.jpg)

### 14. Doosra raasta · naya patient

**Login · pa1**

Patient search mein match na mile toh Register new patient kholein. Naam, mobile, age ya DOB, gender, address, emergency contact aur consent bharein. Possible matches aayein toh pehle verify karein.

Ye alternate form hai. Is walkthrough mein doosra registration submit nahi kiya. Combined booking successful hone par permanent UHID milta hai.

![Doosra raasta · naya patient](tour/new.jpg)

### 15. Doosra visit type · Follow-up

**Login · pa1**

Book follow-up → doctor aur available slot → patient ka UHID search karein. Previous appointments mein sahi visit select karein. Review ke baad hi confirm karein.

Purana UHID rehta hai, naya appointment reference milta hai. Yahan sirf form dikhaya hai. Doctor ki recommendation apne aap confirmed slot nahi banati.

![Doosra visit type · Follow-up](tour/followup.jpg)


## 03 · Patient hospital pahunchta hai

### 16. Reception par patient aaya

**Login · reception**

Booking Management mein M4-90009 kholein. Naam, UHID, doctor aur date match karein. Patient pahunch gaya ho toh Check in → Review → Confirm karein.

Is step mein nayi booking nahi banti. Existing appointment ka status badalta hai.

![Reception par patient aaya](tour/reception.jpg)

### 17. Token issue karein

**Login · reception**

Checked in record kholkar Issue token → Review → Confirm karein. Queue number patient ko batayein.

Check-in aur token do alag actions hain.

![Token issue karein](tour/checked.jpg)

### 18. Queue mein baari

**Login · reception**

Demo mein token 1 mila. Appointment ab In queue hai. Agla kaam nurse karegi.

UH-2041 patient ki ID hai. M4-90009 booking ki ID hai. Token 1 sirf queue ka number hai.

![Queue mein baari](tour/token.jpg)

### 19. Nurse ki entry

**Login · nurse**

Booking Management mein wahi appointment kholein. Record vitals mein measurements aur allergies enter karein. Review → Confirm karein.

Screenshot ki values sirf test data hain. Save ke baad status Ready hota hai.

![Nurse ki entry](tour/ready-form.jpg)

### 20. Doctor ka worklist

**Login · doctor**

Assigned appointment kholein aur Ready status check karein. Start consultation dabayein. History enter karke Review → Confirm karein.

Is demo mein appointment se alag OPD record M5-90010 bana.

![Doctor ka worklist](tour/doctor.jpg)

### 21. OPD aur EMR

**Login · doctor**

OPD & EMR mein encounter M5-90010 kholein. Document assessment mein examination, diagnosis aur plan record karke save karein.

OPD encounter consultation ki file hai. Routine visit se bed reserve nahi hota.

![OPD aur EMR](tour/opd.jpg)

### 22. Consultation ke agle actions

**Login · doctor**

Assessment ke baad zaroorat par lab test, imaging, prescription ya admission request ban sakti hai. Applicable orders sign karne se pehle record karein.

Is example mein assessment kiya. Lab, medicine ya admission ke extra orders submit nahi kiye.

![Consultation ke agle actions](tour/assessment.jpg)

### 23. Visit complete karein

**Login · doctor**

Sign encounter mein summary aur follow-up note enter karke Review → Confirm karein. Signed encounter ke saath linked appointment Completed ho jaati hai.

Consultation charge billing ke liye banta hai. Payment alag step hai. Follow-up booking PA karega.

![Visit complete karein](tour/signed.jpg)


## 04 · Baaki modules ka tour

### 24. Patient Management

**Login · admin**

Patient ko UHID, naam ya mobile se dhoondhein. Card se profile aur allowed history kholein. Reception login se Register patient, contact correction aur document entry hoti hai.

Duplicate record mile toh reception merge request bhejti hai. Admin review karta hai.

![Patient Management](tour/work-3.jpg)

### 25. Booking Management

**Login · admin**

Day, Week ya Month se doctor ka calendar dekhein. Doctor, department, type aur status filters se list chhoti karein. Time ya card kholkar booking dekhein.

Callcentre waitlist aur enquiries dekh sakta hai. Waitlist se slot allocate karna assigned PA ka kaam hai.

![Booking Management](tour/work-4.jpg)

### 26. Follow-up request

**Login · doctor**

Assessed encounter par Create follow-up kholein. Date aur reason save karein. PA ko Follow-up requested record milega. PA Schedule follow-up se open time choose karega.

Ye alternate workflow hai. Pehle se booked follow-up dobara create na karein.

![Follow-up request](tour/work-5.jpg)

### 27. Emergency aur triage

**Login · doctor**

Reception ya nurse Emergency arrival mein identity aur complaint record kare. Nurse Triage mein acuity, vitals aur allergies bhare. Doctor Assess emergency se assessment record kare.

Emergency ka alag workflow hai. Screenshot doctor ka view hai.

![Emergency aur triage](tour/work-6.jpg)

### 28. Admission aur bed

**Login · admin**

Doctor Request admission mein ward aur reason bhare. Bed manager bedmanager se login karke Requested card par Reserve bed, phir Admit aur nurse assignment kare.

Transfer ya discharge ke baad cleaning complete karke bed release karein.

![Admission aur bed](tour/work-7.jpg)

### 29. Nursing aur ward

**Login · nurse**

Assigned patient kholein. Assessment aur observations record karein. Scheduled dose aur administration ka time match karein. Shift ke end par handover record karein.

Apne role ko assigned worklist check karein.

![Nursing aur ward](tour/work-8.jpg)

### 30. Surgery aur OT

**Login · surgeon**

Surgeon surgery request, clearance aur consent record kare. Anaesthesia team pre-op assessment aur otstaff theatre scheduling aur readiness checks kare.

Time-out aur operative note ke baad recovery aur surgical sign-off record hota hai.

![Surgery aur OT](tour/work-9.jpg)

### 31. Laboratory

**Login · doctor**

Doctor OPD se Order laboratory test kare. lab login par sample collection, accession, processing aur result entry hoti hai. labverifier report verify aur release karta hai.

Doctor released result review kar sakta hai. Ye doctor ka screen hai.

![Laboratory](tour/work-10.jpg)

### 32. Radiology

**Login · doctor**

Doctor Order imaging mein modality, region aur reason select kare. imaging login se schedule, screening aur study complete karein. radiologist report sign aur release kare.

Patient ko released report milti hai.

![Radiology](tour/work-11.jpg)

### 33. Pharmacy

**Login · doctor**

Doctor signed prescription banaye. pharmacist login se prescription aur batch check karke medicine dispense kare. Partial dispense ho toh remaining quantity dekhein.

Is screenshot mein doctor ka view hai. Stock issue pharmacist karta hai.

![Pharmacy](tour/work-12.jpg)

### 34. Inventory aur procurement

**Login · admin**

storekeeper requisition raise kare. Admin approve kare. Storekeeper purchase order, receipt, batch, expiry aur stock transfer update kare.

Receipt ke baad location balance verify karein.

![Inventory aur procurement](tour/work-13.jpg)

### 35. Billing aur payments

**Login · cashier**

Unbilled charges kholein. Patient aur services check karein. Deposit adjust karke invoice generate karein. Payment record karke receipt aur balance dekhein.

Mira ka encounter sign hua tha. Is tour mein payment collect nahi kiya.

![Billing aur payments](tour/work-14.jpg)

### 36. Insurance aur TPA

**Login · cashier**

Policy verify karein, eligibility check karein aur pre-authorization maangein. Outstanding invoice se claim submit karein. Accountant approval, denial ya settlement record kare.

Denial par appeal aur settlement ke baad remaining balance ka option dekhein.

![Insurance aur TPA](tour/work-15.jpg)

### 37. Finance aur accounting

**Login · admin**

Financial statements mein Trial balance, Profit and loss ya Balance sheet choose karein. Period select karein. accountant journal entry aur reconciliation karta hai.

Admin approval aur period close alag actions hain.

![Finance aur accounting](tour/work-16.jpg)

### 38. Revenue report

**Login · admin**

Sidebar → Revenue kholein. Facility, date range aur department select karke collections aur trends dekhein.

Main dashboard se alag revenue page hai.

![Revenue report](tour/revenue.jpg)

### 39. Professional settlement

**Login · admin**

Admin contract approve kare. Accountant signed consultation se fee calculate kare aur compliance review kare. Admin approval ke baad simulated payout record ho sakta hai.

Patient bill aur doctor ki professional fee settlement alag records hain.

![Professional settlement](tour/work-17.jpg)

### 40. Patient portal

**Login · patient**

Apne appointments, released reports, prescription aur bill dekhein. Communication preference update karein. caregiver ko sirf authorized dependent ka data milta hai.

Nayi booking ke liye assigned PA se contact karein.

![Patient portal](tour/work-18.jpg)

### 41. Reports aur analytics

**Login · admin**

Metric aur scope chunein. Filtered report review karein, notes add karein aur available export option use karein.

Report ka period aur facility check karna zaroori hai.

![Reports aur analytics](tour/work-19.jpg)

### 42. Internal AI Assistant

**Login · admin**

Bed occupancy ka summary generate karein. Bed board se numbers verify karein. Mark reviewed ke baad reviewed JSON export kar sakte hain.

Ye internal synthetic summary hai. Public website chatbot aur real message delivery is demo mein nahi hain.

![Internal AI Assistant](tour/work-20.jpg)

### 43. Administration aur settings

**Login · admin**

Department, service price aur operational settings dekhein. Doctor ki regular weekly timing Doctor Management mein set karein. User accounts ke liye User Management kholein.

Demo data reset se saved work hat sakta hai. Tour ke liye reset ki zaroorat nahi hai.

![Administration aur settings](tour/work-21.jpg)

### 44. Access audit aur logout

**Login · admin**

Access audit mein login aur permission activity check karein. Operational changes ke liye record ki Activity ya Administration ka log dekhein. Profile se Log out karein.

Practice ke liye pa1 → reception → nurse → doctor isi order mein ek hi browser profile par use karein.

![Access audit aur logout](tour/audit.jpg)

