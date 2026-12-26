# Campus Facility Fault Reporting System: project documentation

Dec 18, 2026 · @Nana Kojo

## 1. Software Requirements Specification

The system lets students report facility faults online, lets the facilities office assign each report to a technician, and emails the reporter as the report progresses. Text in \[square brackets\] is for the group to complete.

| Item | Detail |
| --- | --- |
| Project | Campus Facility Fault Reporting System |
| Course | \[Course code and title\] |
| Group | \[Group name or number\] |
| Members | \[Member A\], \[Member B\], \[Member C\], \[Member D\] |
| Version | 1.0 (draft for review) |

### 1.1 Purpose

This document states what the Campus Facility Fault Reporting System must do and the conditions it must meet. It is the agreed reference for design, development and testing, and is written for the project team, the course lecturer and facilities staff who review the system.

### 1.2 Problem statement

Faults in hostels and lecture blocks, such as broken lights, leaking taps and dead sockets, are reported by word of mouth, paper logbooks or messaging groups. Reports get lost, students cannot see whether anyone is acting on them, and the facilities office has no record of how long repairs take. \[Replace with findings from the week 1 interviews.\]

### 1.3 Scope

**In scope**

- Online submission of fault reports by students
- Tracking of each report’s status by the student who submitted it
- Review, prioritisation and assignment of reports by the facilities office
- Job lists and status updates for technicians
- Email notifications when a report changes status

**Out of scope**

- Spare-parts inventory and repair costs
- Technician scheduling and shift planning
- A native mobile app (the system is a mobile-friendly website)
- Integration with the university’s student or staff records

### 1.4 Definitions

| Term | Meaning |
| --- | --- |
| Report | A record of one fault submitted by a student |
| Reporter | The student who submitted a report |
| Admin | A facilities officer who reviews and assigns reports |
| Technician | A member of maintenance staff who carries out repairs |
| Status | The current stage of a report in its lifecycle (section 1.9) |
| Reference number | A unique identifier given to each report, in the form FLT-0001 |

### 1.5 Users

| User | Description | Main goals |
| --- | --- | --- |
| Student | Any registered student living or studying on campus | Report a fault in under two minutes and see what is happening to it |
| Admin | Facilities officer responsible for maintenance requests | See every open report, decide priority, assign work, monitor progress |
| Technician | Electrician, plumber, carpenter or general maintenance worker | See the jobs assigned to them and record the work done |

### 1.6 Operating environment and constraints

- The system is a web application built with Next.js and runs in current versions of Chrome, Safari, Firefox and Edge.
- Firebase Authentication manages accounts and Cloud Firestore stores all data.
- An external email service sends notifications. This is the project’s required external service.
- The system must run on the free tiers of its hosting, database and email providers.
- The project must be completed in 10 weeks by a team of four to five students.

### 1.7 Functional requirements

Priority uses Must (required for the final demo), Should (planned, dropped only if time runs out) and Could (stretch).

**Accounts and access**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-01 | A visitor can register with name, email and password. New accounts receive the Student role. | Must |
| FR-02 | A user can sign in, sign out and reset a forgotten password by email. | Must |
| FR-03 | An admin can change a user’s role to Technician or Admin. | Must |
| FR-04 | Each user sees only the pages and data permitted for their role. | Must |

**Reporting**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-05 | A student who has verified their email address can submit a report with building, room or location, category and description, up to 10 reports in 24 hours. | Must |
| FR-06 | The system gives each new report a unique reference number and the status Submitted. | Must |
| FR-07 | A student can attach one photo to a report. | Could |

**Tracking**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-08 | A student can view a list of their own reports with the current status of each. | Must |
| FR-09 | A student can open a report and view its status history with dates and notes. | Must |
| FR-10 | A student can confirm that a resolved fault is fixed, or reopen the report with a reason. | Should |

**Administration**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-11 | An admin can view all reports and filter them by status, category, building and priority. | Must |
| FR-12 | An admin can set a report’s priority to Low, Medium or High when assigning it, and change it until the job is resolved. | Must |
| FR-13 | An admin can assign a report to a technician and reassign it later, including after work has started. | Must |
| FR-14 | An admin can reject a report as invalid or duplicate, giving a reason. | Should |
| FR-15 | An admin can view a summary of reports by status and category and the average time to resolve. | Could |

**Technician work**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-16 | A technician can view the jobs assigned to them, highest priority first. | Must |
| FR-17 | A technician can mark an assigned job as In progress. | Must |
| FR-18 | A technician can mark a job as Resolved and must enter a resolution note. | Must |

**Notifications and records**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-19 | The system emails the reporter when a report is submitted, assigned, resolved or rejected. | Must |
| FR-20 | The system emails the technician when a job is assigned to them. | Should |
| FR-21 | The system keeps a log of every email it attempts, with the outcome. | Should |
| FR-22 | The system records every status change with the user, date, time and note. | Must |
| FR-23 | The system blocks any status change that the lifecycle rules do not allow. | Must |

### 1.8 Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-01 | Usability | All pages are usable on a phone screen 360 px wide. A first-time user can submit a report in under two minutes. |
| NFR-02 | Performance | Each page displays within 3 seconds on a typical campus mobile connection. |
| NFR-03 | Security | Every page except sign-in and registration requires an account. Role permissions are enforced on the server and in the database rules, not only in the user interface. |
| NFR-04 | Privacy | The system collects only name, email and fault location. A reporter’s details are visible only to admins and the assigned technician. |
| NFR-05 | Reliability | A failed email never blocks or reverses a status change. The failure is logged. |
| NFR-06 | Maintainability | The status rules live in one module covered by automated tests that run on every push to GitHub. |
| NFR-07 | Compatibility | The system works in the current versions of Chrome, Safari, Firefox and Edge. |

### 1.9 Report lifecycle rules

A report always has exactly one status. Closed and Rejected are final.

| From | To | Who can make the change | Condition |
| --- | --- | --- | --- |
| (new) | Submitted | Student | All required fields completed |
| Submitted | Assigned | Admin | A technician is selected |
| Submitted | Rejected | Admin | A reason is entered |
| Assigned | Assigned | Admin | Reassignment to a different technician |
| Assigned | In progress | Assigned technician | None |
| In progress | Assigned | Admin | Reassignment to a different technician |
| In progress | Resolved | Assigned technician | A resolution note is entered |
| Resolved | Closed | Reporter or admin | None |
| Resolved | Reopened | Reporter | A reason is entered |
| Reopened | Assigned | Admin | A technician is selected |

### 1.10 Use cases

| ID | Use case | Primary actor | Requirements |
| --- | --- | --- | --- |
| UC-01 | Register and sign in | Any user | FR-01, FR-02 |
| UC-02 | Submit a fault report | Student | FR-05, FR-06, FR-07, FR-19 |
| UC-03 | Track a report | Student | FR-08, FR-09 |
| UC-04 | Confirm or reopen a resolved report | Student | FR-10 |
| UC-05 | Review and assign a report | Admin | FR-11, FR-12, FR-13, FR-19, FR-20 |
| UC-06 | Reject a report | Admin | FR-14, FR-19 |
| UC-07 | Update a job | Technician | FR-16, FR-17, FR-18, FR-19 |
| UC-08 | Manage user roles | Admin | FR-03 |
| UC-09 | View the summary | Admin | FR-15 |

**UC-02 Submit a fault report**

- **Actor:** Student
- **Precondition:** The student is signed in.
- **Postcondition:** A report exists with status Submitted and the student has received a confirmation email.

Main flow:

1. The student opens the report form.
2. The student selects a building, enters the room or location, selects a category and describes the fault.
3. The student submits the form.
4. The system validates the fields, creates the report with a reference number and the status Submitted, and records the first history entry.
5. The system emails the reference number to the student.
6. The system shows the new report in the student’s report list.

Alternative flows:

- **A required field is empty:** the system highlights the field and does not create the report.
- **The email fails to send:** the report is still created and the failure is logged (NFR-05).

**UC-05 Review and assign a report**

- **Actor:** Admin
- **Precondition:** The admin is signed in and at least one report has the status Submitted or Reopened.
- **Postcondition:** The report has the status Assigned, a priority and a named technician. The reporter and the technician have been emailed.

Main flow:

1. The admin opens the dashboard and filters for Submitted reports.
2. The admin opens a report and reads the details.
3. The admin sets the priority.
4. The admin selects a technician and confirms the assignment.
5. The system checks the lifecycle rules, changes the status to Assigned and records the history entry.
6. The system emails the reporter and the technician.

Alternative flows:

- **The report is invalid or a duplicate:** the admin rejects it with a reason (UC-06).
- **No technician is selected:** the system does not change the status.

**UC-07 Update a job**

- **Actor:** Technician
- **Precondition:** The technician is signed in and has at least one assigned report.
- **Postcondition:** The report has the status In progress or Resolved, with a history entry. On Resolved, the reporter has been emailed.

Main flow:

1. The technician opens the job list.
2. The technician opens a job and marks it In progress when work begins.
3. When the repair is complete, the technician enters a resolution note and marks the job Resolved.
4. The system checks the lifecycle rules, updates the status and records the history entry.
5. The system emails the reporter that the fault is resolved.

Alternative flow:

- **The resolution note is empty:** the system does not change the status to Resolved.

### 1.11 Assumptions and dependencies

- Every student and staff member has an email address and can reach it from a phone.
- The list of buildings and technicians is entered by the team before launch and maintained by an admin.
- The first admin account is created by the team directly in the database.
- The system depends on Firebase and the email provider being available.
- &#91;Confirm each assumption during the week 1 interviews.\]

## 2. UML diagrams

Five diagrams describe the system: who uses it, what it stores, how the two main interactions run and how a report moves through its lifecycle. They use the same names as the requirements in section 1 and the data model in section 3.

### 2.1 Use case diagram

Students, technicians and admins each have their own use cases, and four of them include sending a notification email through the external email service.

&#91;image: Use case diagram\]

### 2.2 Class diagram

A report belongs to one reporter and one building, may have one assigned technician, and owns its history entries. The status rules and notification service are the two classes that hold behaviour.

&#91;image: Class diagram\]

### 2.3 Sequence diagram: submit a fault report (UC-02)

The report and its first history entry are saved before the email is sent, so a failed email never loses a report.

&#91;image: Sequence diagram: submit a fault report\]

### 2.4 Sequence diagram: assign a report (UC-05)

The server route asks the status rules module before it changes anything, then notifies both the reporter and the technician.

&#91;image: Sequence diagram: assign a report\]

### 2.5 State diagram: report lifecycle

A report ends in one of two final states, Closed or Rejected. Each transition is labelled with the user who can make it, matching the rules in section 1.9.

&#91;image: State diagram: report lifecycle\]

## 3. Design document

The system is a single Next.js web application that uses Firebase for accounts and data and an email service for notifications. Every status change passes through one server-side module, so the lifecycle rules are enforced in one place.

### 3.1 Architecture

&#91;image: Architecture diagram\]

Pages read data directly from Firestore, limited by the database access rules. All writes that change a report go to a server route, which verifies the user, applies the status rules, saves the change with a history entry and then sends the email.

### 3.2 Technology choices

| Component | Choice | Reason |
| --- | --- | --- |
| Web application | Next.js (React) | One codebase for pages and server routes; the team’s chosen framework |
| Accounts | Firebase Authentication, email and password | Handles password storage and reset emails securely |
| Database | Cloud Firestore | Hosted, no server to manage, live updates for dashboards |
| External service | Email service called from server routes | Free tier, no sender approval needed; \[name the provider chosen in week 3\] |
| Hosting | \[Hosting provider with a free tier for Next.js\] | Automatic deployment from GitHub |
| Version control | GitHub with pull requests | Required commit history; review before merging |
| Automated tests | \[Test runner chosen by the team\] run by GitHub Actions | Tests run on every push |

### 3.3 Data model

Firestore stores data as documents grouped into collections. The class diagram in section 2.2 shows the same structure.

**users** (one document per account; the document ID is the Firebase Authentication user ID)

| Field | Type | Notes |
| --- | --- | --- |
| name | text | Full name |
| email | text | Same as the sign-in email |
| role | text | student, technician or admin |
| trade | text | Technicians only: electrical, plumbing, carpentry or general |
| createdAt | timestamp | Set on registration |

**buildings** (maintained by an admin)

| Field | Type | Notes |
| --- | --- | --- |
| name | text | For example a hostel or lecture block name |
| type | text | hostel, lecture block or other |
| active | true/false | Inactive buildings are hidden from the form |

**reports**

| Field | Type | Notes |
| --- | --- | --- |
| reference | text | FLT-0001, generated on creation |
| reporterId | text | users document ID |
| reporterName | text | Copied from the user for fast listing |
| buildingId | text | buildings document ID |
| buildingName | text | Copied from the building for fast listing |
| location | text | Room number or description of the place |
| category | text | electrical, plumbing, carpentry or other |
| description | text | Up to 500 characters |
| photoUrl | text | Optional (FR-07) |
| status | text | One of the seven statuses in section 1.9 |
| priority | text | low, medium or high; empty until an admin sets it |
| technicianId | text | Empty until assigned |
| technicianName | text | Copied from the user for fast listing |
| createdAt | timestamp | Set on creation |
| updatedAt | timestamp | Set on every change |
| resolvedAt | timestamp | Set when the status becomes Resolved; used for the summary |

**reports/{reportId}/history** (one document per status or priority change)

| Field | Type | Notes |
| --- | --- | --- |
| fromStatus | text | Empty for the first entry |
| toStatus | text | The new status |
| changedBy | text | users document ID |
| changedByName | text | Copied from the user |
| note | text | Reason, resolution note or assignment note |
| change | text | priority when only the priority changed; otherwise absent |
| changedAt | timestamp | Set by the server |

**emailLog**

| Field | Type | Notes |
| --- | --- | --- |
| reportId | text | The report the email is about |
| recipient | text | Email address |
| template | text | submitted, assigned, jobAssigned, resolved or rejected |
| outcome | text | sent or failed |
| error | text | Provider message when the outcome is failed |
| sentAt | timestamp | Set by the server |

**counters/reports** holds the last reference number used. It is read and increased in one database transaction so two reports never receive the same number.

### 3.4 Pages

| Page | Who can open it | Purpose |
| --- | --- | --- |
| /register, /login, /reset-password | Anyone | Account creation and sign-in (FR-01, FR-02) |
| /reports | Student | List of the student’s own reports (FR-08) |
| /reports/new | Student | Report form (FR-05 to FR-07) |
| /reports/\[id\] | Reporter, admin, assigned technician | Report details, status history and the actions allowed for the viewer (FR-09, FR-10) |
| /admin | Admin | All reports with filters (FR-11) |
| /admin/reports/\[id\] | Admin | Set priority, assign, reject (FR-12 to FR-14) |
| /admin/users | Admin | Change user roles (FR-03) |
| /admin/summary | Admin | Counts and average time to resolve (FR-15) |
| /jobs | Technician | Assigned jobs, highest priority first (FR-16) |

### 3.5 Server routes

| Route | Called by | Action |
| --- | --- | --- |
| POST /api/reports | Student | Validate the form, check the email address is verified and the daily limit, generate the reference number, create the report and first history entry, email the reporter |
| POST /api/reports/\[id\]/assign | Admin | Set priority and technician, change status to Assigned, email reporter and technician |
| POST /api/reports/\[id\]/priority | Admin | Change only the priority of an assigned or in-progress report and record it in the history |
| POST /api/reports/\[id\]/reject | Admin | Change status to Rejected with a reason, email the reporter |
| POST /api/reports/\[id\]/start | Assigned technician | Change status to In progress |
| POST /api/reports/\[id\]/resolve | Assigned technician | Change status to Resolved with a resolution note, email the reporter |
| POST /api/reports/\[id\]/close | Reporter or admin | Change status to Closed |
| POST /api/reports/\[id\]/reopen | Reporter | Change status to Reopened with a reason |
| POST /api/users/\[id\]/role | Admin | Change a user’s role |

Every route follows the same four steps: verify the signed-in user and load their role, ask the status rules module whether the change is allowed, save the report and its history entry together, then send the email and write the email log.

### 3.6 Status rules module

One module holds the table in section 1.9 and exposes a single check: given the current status, the requested status, the user’s role and whether the user is the reporter or the assigned technician, it answers allowed or not allowed with a reason. Server routes call it before every change, and the pages call it to decide which buttons to show. Because it has no database or network code, it is the main target of the automated tests (section 4.4).

### 3.7 Access rules

Firestore security rules apply these limits even if someone bypasses the user interface.

| Collection | Student | Technician | Admin |
| --- | --- | --- | --- |
| users | Read and edit own name only | Read own document | Read all |
| buildings | Read | Read | Read and write |
| reports | Read own reports | Read reports assigned to them | Read all |
| reports history | Read for own reports | Read for assigned reports | Read all |
| emailLog | No access | No access | Read |

No user writes to reports, history, emailLog or the role field directly. Those writes are made only by the server routes.

### 3.8 Email notifications

| Trigger | Recipient | Subject line |
| --- | --- | --- |
| Report submitted | Reporter | We received your report FLT-0001 |
| Report assigned | Reporter | Your report FLT-0001 has been assigned |
| Report assigned | Technician | New job assigned: FLT-0001 |
| Report resolved | Reporter | Your report FLT-0001 has been resolved |
| Report rejected | Reporter | Update on your report FLT-0001 |

Each email states the reference number, location, new status and any note, with a link to the report page. If the email service returns an error, the status change stands and the failure is written to emailLog (NFR-05).

### 3.9 Design decisions

| Decision | Alternative considered | Reason for the choice |
| --- | --- | --- |
| Status changes only through server routes | Pages write to Firestore directly | Rules, history and email stay together and cannot be skipped |
| Role stored in the users document | A separate roles collection | One read gives the role; simple to explain and test |
| Names copied into each report | Look up user and building on every list row | Lists load with one query, which keeps pages fast (NFR-02) |
| History as a sub-collection | A list inside the report document | History grows without limit and loads only when a report is opened |
| Email instead of SMS | SMS gateway | No cost and no sender registration; every user already has email |

## 4. Test plan

Testing confirms that every Must requirement works for each user role and that no status change can break the lifecycle rules. Automated tests cover the status rules; manual test cases cover each feature end to end. Results are recorded in sections 4.4 to 4.7 during week 8.

### 4.1 Scope

- **In scope:** all Must and Should requirements in section 1.7, the non-functional requirements in section 1.8 and the access rules in section 3.7.
- **Out of scope:** load testing beyond a single class of users, and testing of the Firebase and email providers’ own services.

### 4.2 Test levels

| Level | What is tested | How | Who | When |
| --- | --- | --- | --- | --- |
| Unit (automated) | Status rules module and form validation | Test runner, run by GitHub Actions on every push | Developer who writes the code | From week 5 |
| Integration | Server routes with the database and email service | Manual calls against a test Firebase project; email service in test mode | Tester | Weeks 6 to 7 |
| Access rules | Each role can read only what section 3.7 allows | Manual attempts while signed in as each role | Tester | Week 8 |
| System | Each use case from start to finish | Manual test cases in section 4.5 | Tester and one other member | Week 8 |
| Usability | A first-time user can report a fault unaided | Observed trial with 3 to 5 students and one staff member | Whole team | Week 8 |

### 4.3 Environment, entry and exit criteria

- **Environment:** a separate Firebase project for testing, loaded with sample buildings, one admin, two technicians and three students. Tests run on one Android phone, one iPhone and one laptop.
- **Entry criteria:** the feature is merged to the main branch, the automated tests pass and the test data is loaded.
- **Exit criteria:** every Must test case passes, no open defect is rated High, and every remaining defect is listed in section 4.7.

### 4.4 Automated test cases

These tests call the status rules module directly, so they need no database or network.

| ID | Test | Expected result | Result |
| --- | --- | --- | --- |
| AT-01 | Admin changes Submitted to Assigned with a technician selected | Allowed | Not run |
| AT-02 | Admin changes Submitted to Assigned with no technician | Not allowed | Not run |
| AT-03 | Student changes Submitted to Assigned | Not allowed | Not run |
| AT-04 | Assigned technician changes Assigned to In progress | Allowed | Not run |
| AT-05 | A different technician changes Assigned to In progress | Not allowed | Not run |
| AT-06 | Assigned technician changes In progress to Resolved with a note | Allowed | Not run |
| AT-07 | Assigned technician changes In progress to Resolved with an empty note | Not allowed | Not run |
| AT-08 | Technician changes Assigned directly to Resolved | Not allowed | Not run |
| AT-09 | Reporter changes Resolved to Closed | Allowed | Not run |
| AT-10 | Reporter changes Resolved to Reopened with a reason | Allowed | Not run |
| AT-11 | A student who is not the reporter changes Resolved to Closed | Not allowed | Not run |
| AT-12 | Any user changes a Closed or Rejected report | Not allowed | Not run |
| AT-13 | Admin changes Submitted to Rejected with an empty reason | Not allowed | Not run |
| AT-14 | Report form with an empty description is validated | Validation error returned | Not run |
| AT-15 | Admin changes In progress to Assigned with a different technician | Allowed | Not run |
| AT-16 | Admin changes In progress to Assigned with the same technician, or none | Not allowed | Not run |
| AT-17 | Admin changes only the priority | Allowed for Assigned and In progress; otherwise not allowed | Not run |

### 4.5 Manual test cases

| ID | Requirement | Steps | Expected result | Result |
| --- | --- | --- | --- | --- |
| MT-01 | FR-01 | Register with a new email and a valid password | Account created with the Student role; the report list opens | Not run |
| MT-02 | FR-01 | Register with an email that is already in use | Error message shown; no second account created | Not run |
| MT-03 | FR-02 | Sign in with a wrong password | Error message shown; user stays on the sign-in page | Not run |
| MT-04 | FR-02 | Request a password reset | Reset email arrives; the new password works | Not run |
| MT-05 | FR-04 | Signed in as a student, open /admin | Access refused; user is redirected | Not run |
| MT-06 | FR-05, FR-06 | Submit a complete report | Report appears in the list with a reference number and status Submitted | Not run |
| MT-07 | FR-05 | Submit the form with the description empty | Field highlighted; no report created | Not run |
| MT-08 | FR-19 | Check the reporter’s inbox after MT-06 | Confirmation email with the reference number arrives | Not run |
| MT-09 | FR-08 | Signed in as a second student, open the report list | The first student’s reports are not shown | Not run |
| MT-10 | FR-09 | Open a report after it has been assigned | History shows Submitted and Assigned entries with dates and names | Not run |
| MT-11 | FR-11 | As admin, filter the dashboard by status and by building | Only matching reports are listed | Not run |
| MT-12 | FR-12, FR-13 | As admin, set priority High and assign a technician | Status becomes Assigned; priority and technician are shown | Not run |
| MT-13 | FR-19, FR-20 | Check both inboxes after MT-12 | Reporter and technician each receive an email | Not run |
| MT-14 | FR-14 | As admin, reject a report with a reason | Status becomes Rejected; reporter is emailed the reason | Not run |
| MT-15 | FR-16 | As a technician, open the job list | Only jobs assigned to this technician are shown, High priority first | Not run |
| MT-16 | FR-17 | As the technician, mark a job In progress | Status becomes In progress; history entry added | Not run |
| MT-17 | FR-18 | Mark the job Resolved with a note | Status becomes Resolved; reporter is emailed | Not run |
| MT-18 | FR-18 | Mark a job Resolved with the note empty | Change refused; message asks for a note | Not run |
| MT-19 | FR-10 | As the reporter, confirm the fix | Status becomes Closed; no further actions are offered | Not run |
| MT-20 | FR-10 | As the reporter, reopen a resolved report with a reason | Status becomes Reopened; report returns to the admin’s list | Not run |
| MT-21 | FR-03 | As admin, change a student’s role to Technician | The user now sees the job list and appears in the assignment list | Not run |
| MT-22 | FR-23 | As a technician, call the resolve route for a job assigned to someone else | Request refused; status unchanged | Not run |
| MT-23 | NFR-05 | Assign a report while the email service key is disabled | Status still becomes Assigned; a failed entry appears in emailLog | Not run |
| MT-24 | NFR-01 | Complete MT-06 on a phone 360 px wide | All fields and buttons are visible and usable without sideways scrolling | Not run |
| MT-25 | NFR-03 | Signed out, open a report page by its address | Sign-in page is shown; no report data is visible | Not run |
| MT-26 | FR-05 | Register a new account and open the report form before and after opening the link in the verification email | Before: a notice asks to verify the address. After: the form is shown and a report can be submitted | Not run |
| MT-27 | FR-13 | As admin, reassign a job that is In progress to another technician | Status returns to Assigned; the new technician sees the job and the first no longer does | Not run |
| MT-28 | FR-12 | As admin, change the priority of an assigned job | The new priority is shown; the status and technician stay the same; history entry added | Not run |

### 4.6 Usability trial

Each participant is asked to report a fault, then find out its status, with no instructions. The team records the measures below.

| Measure | Target | Result |
| --- | --- | --- |
| Participants who submit a report unaided | At least 4 of 5 | Not run |
| Median time to submit a report | Under 2 minutes | Not run |
| Participants who find the report’s status unaided | At least 4 of 5 | Not run |
| Problems observed | Listed and rated | Not run |

### 4.7 Defect log and results summary

Each failed test is logged with an ID, the test case, a description, a severity (High, Medium or Low), the member who fixed it and the retest result.

| Defect ID | Test case | Description | Severity | Fixed by | Retest |
| --- | --- | --- | --- | --- | --- |
| \[D-01\] | \[MT-00\] | \[What happened and what was expected\] | \[High, Medium or Low\] | \[Member\] | \[Pass or Fail\] |

Results summary, completed at the end of week 8: \[number\] automated tests run, \[number\] passed; \[number\] manual tests run, \[number\] passed; \[number\] defects found, \[number\] fixed, \[number\] open.

## 5. Risk register

Twelve risks are tracked; the three rated High are uneven contribution, late integration of the email service and failure of the live demo. The project manager reviews the register at every role rotation (weeks 3, 6 and 9) and updates the Status column.

Rating combines likelihood and impact: High needs action now, Medium is monitored weekly, Low is reviewed at each rotation.

| ID | Risk | Likelihood | Impact | Rating | Mitigation | Fallback if it happens | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-01 | One or more members contribute little, leaving gaps in the commit history | Medium | High | High | Named tasks for every member in each sprint plan; weekly check of commits per member | Project manager reassigns tasks and raises it with the lecturer early | Project manager | Open |
| R-02 | Email integration takes longer than planned or the free tier is too limited | Medium | High | High | Trial email sent in week 3, before any feature depends on it | Switch to a second provider; server route design keeps the change in one file | Lead developer | Open |
| R-03 | The live demo fails because of network or service problems | Medium | High | High | Rehearse twice on the presentation network; pre-load demo accounts and reports | Play a recorded video of the full flow | Project manager | Open |
| R-04 | Scope grows beyond the agreed features | Medium | Medium | Medium | Scope fixed in section 1.3; new ideas go to a stretch list | Drop Could requirements first, then Should | Project manager | Open |
| R-05 | Facilities staff are not available for interviews or trials | Medium | Medium | Medium | Approach hall porters and hostel managers as well as the facilities office in week 1 | Base requirements on student interviews and state the assumption in the SRS | Documentation lead | Open |
| R-06 | Members are unfamiliar with Next.js or Firebase | Medium | Medium | Medium | Short tutorial task for everyone in week 3; pair experienced with less experienced members | Lead developer reviews and supports the first tasks of each member | Lead developer | Open |
| R-07 | Access rules are wrong and users can see other people’s reports | Low | High | Medium | Access rules written with the data model; tested in week 8 as each role (MT-05, MT-09, MT-25) | Fix before the demo; treat as a High defect | Tester | Open |
| R-08 | Free-tier limits of Firebase or hosting are reached | Low | Medium | Low | Keep test data small; check the usage page weekly | Create a fresh project and reload the sample data | Lead developer | Open |
| R-09 | A member is unavailable through illness, exams or other coursework | Medium | Medium | Medium | No task is known to only one person; all work is pushed to GitHub daily | Another member takes over the task from the last commit | Project manager | Open |
| R-10 | Merge conflicts or a broken main branch delay the team | Medium | Low | Low | Small pull requests, one review before merging, automated tests on every push | Revert the breaking commit and fix on a branch | Lead developer | Open |
| R-11 | Documents drift from what was actually built | Medium | Medium | Medium | Documentation lead updates the SRS and design in the same sprint as any change | Full document review in week 9 against the working system | Documentation lead | Open |
| R-12 | Personal data (names, emails, room numbers) is exposed or misused | Low | High | Medium | Collect the minimum (NFR-04); use sample data in demos; no real data in screenshots | Remove the data and inform the lecturer | Tester | Open |

## 6. Sprint plans

The project runs as a three-week foundation stage, five one-week build sprints (weeks 4 to 8) and a two-week release stage. All Must features are complete by the end of sprint 4, and sprint 5 is reserved for testing and fixes.

### 6.1 Roles and rotation

Roles rotate every three weeks. Every member writes code in every sprint, whatever their role.

| Weeks | Project manager | Lead developer | Tester | Documentation lead |
| --- | --- | --- | --- | --- |
| 1 to 3 | \[Member A\] | \[Member B\] | \[Member C\] | \[Member D\] |
| 4 to 6 | \[Member B\] | \[Member C\] | \[Member D\] | \[Member A\] |
| 7 to 10 | \[Member C\] | \[Member D\] | \[Member A\] | \[Member B\] |

A fifth member works as a developer in the first block and takes a named role in the next.

| Role | Responsibilities |
| --- | --- |
| Project manager | Writes the sprint plan, runs meetings, tracks tasks, updates the risk register |
| Lead developer | Reviews pull requests, keeps the main branch working, decides technical questions |
| Tester | Maintains the test plan, runs manual tests, logs defects, checks automated tests pass |
| Documentation lead | Keeps the SRS, diagrams and design document in step with the system |

### 6.2 Working agreement

- **Sprint planning:** start of each week, 30 minutes. The project manager confirms tasks and owners.
- **Check-in:** a short message from each member three times a week: done, doing next, blocked by.
- **Review and retrospective:** end of each week, 30 minutes. Demonstrate what works, then agree one thing to improve.
- **Definition of done:** the code is merged through a reviewed pull request, automated tests pass, the feature works on a phone, and any affected document is updated.

### 6.3 Foundation stage (weeks 1 to 3)

| Week | Goal | Tasks | Output |
| --- | --- | --- | --- |
| 1 | Understand the problem and set up | Interview 5 to 10 students and one facilities staff member; agree roles; create the GitHub repository; every member makes a first commit | Problem statement; interview notes; repository |
| 2 | Agree the requirements | Review and correct the SRS against the interview findings; confirm scope; start the risk register | SRS version 1.0; use case diagram; risk register |
| 3 | Agree the design and prove the stack | Review the design document and diagrams; create the Next.js and Firebase projects; deploy an empty application; send one trial email; each member completes a short tutorial task | Design document; UML diagrams; deployed skeleton; trial email received |

### 6.4 Sprint 1 (week 4): accounts and report submission

Goal: a student can register, sign in and submit a report.

| Task | Requirements | Owner | Estimate (hours) |
| --- | --- | --- | --- |
| Registration, sign-in, sign-out and password reset pages | FR-01, FR-02 | \[Member A\] | 6 |
| Users collection, role loading and page protection by role | FR-04 | \[Member B\] | 6 |
| Buildings collection with sample data; report form page | FR-05 | \[Member C\] | 6 |
| Create-report server route with reference number | FR-06 | \[Member D\] | 6 |
| Test plan reviewed; manual tests MT-01 to MT-07 run |  | Tester | 2 |

### 6.5 Sprint 2 (week 5): tracking and status rules

Goal: a student can follow a report, and the lifecycle rules exist with automated tests.

| Task | Requirements | Owner | Estimate (hours) |
| --- | --- | --- | --- |
| Student report list page | FR-08 | \[Member A\] | 4 |
| Report detail page with status history | FR-09, FR-22 | \[Member B\] | 6 |
| Status rules module | FR-23 | \[Member C\] | 5 |
| Automated tests AT-01 to AT-14 and GitHub Actions set-up | NFR-06 | \[Member D\] | 6 |
| Firestore access rules for users and reports | NFR-03 | \[Member B\] | 3 |

### 6.6 Sprint 3 (week 6): admin dashboard

Goal: an admin can review, prioritise, assign and reject reports.

| Task | Requirements | Owner | Estimate (hours) |
| --- | --- | --- | --- |
| Admin dashboard with filters | FR-11 | \[Member A\] | 6 |
| Assign server route and admin report page (priority, technician) | FR-12, FR-13 | \[Member B\] | 6 |
| Reject server route and form | FR-14 | \[Member C\] | 3 |
| User role management page and route | FR-03 | \[Member D\] | 5 |
| Risk register review; role rotation hand-over notes |  | Project manager | 1 |

### 6.7 Sprint 4 (week 7): technician work and email

Goal: the full lifecycle works from Submitted to Closed, with emails at each step.

| Task | Requirements | Owner | Estimate (hours) |
| --- | --- | --- | --- |
| Technician job list page | FR-16 | \[Member A\] | 4 |
| Start and resolve server routes and buttons | FR-17, FR-18 | \[Member B\] | 5 |
| Email sending module, templates and email log | FR-19, FR-20, FR-21 | \[Member C\] | 7 |
| Confirm and reopen routes and buttons | FR-10 | \[Member D\] | 4 |
| Stretch, only if all of the above is done: summary page, photo upload | FR-15, FR-07 | Any | 4 |

### 6.8 Sprint 5 (week 8): feature freeze and testing

Goal: every Must test case passes and results are recorded. No new features are added.

| Task | Requirements | Owner | Estimate (hours) |
| --- | --- | --- | --- |
| Run manual tests MT-01 to MT-28 and record results | Section 4.5 | Tester and \[Member B\] | 6 |
| Access rules testing as each role | Section 3.7 | Tester | 3 |
| Usability trial with 3 to 5 students and one staff member | Section 4.6 | Whole team | 4 |
| Fix defects, highest severity first | Section 4.7 | All developers | 10 |
| Load demo accounts and sample reports |  | Lead developer | 2 |

### 6.9 Release stage (weeks 9 and 10)

| Week | Goal | Tasks | Output |
| --- | --- | --- | --- |
| 9 | Finalise and rehearse | Update the SRS, diagrams and design document to match the system; complete the test results summary; prepare slides; rehearse the demo twice; record a backup video; draft individual reflections | Final documents; slides; backup video |
| 10 | Submit and present | Final check of the repository and README; submit all documents; deliver the 10-minute demo; submit reflections | Submission; presentation |
