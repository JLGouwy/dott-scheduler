# Roadmap: Dott Meeting Room Scheduler

## Overview

Dott Scheduler ships as a single Next.js monolith: a public calendar and booking form, a password-protected backoffice for the operator, and an email notification layer that connects them. The roadmap follows the dependency graph the product itself imposes -- data model first, then the booking flow the public uses every day, then the email backbone that makes the backoffice useful, then the backoffice itself, and finally the cancellation flow that closes the booking lifecycle. Five phases. Every v1 requirement mapped. Nothing built that is not needed.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Data model, timezone strategy, and project scaffolding
- [ ] **Phase 2: Calendar and Booking** - Public calendar view and booking submission flow
- [ ] **Phase 3: Notifications** - Email infrastructure and all booking-event notifications
- [ ] **Phase 4: Backoffice** - Operator login, dashboard, and approval workflow
- [ ] **Phase 5: Cancellation** - Secure token-based self-service cancellation

## Phase Details

### Phase 1: Foundation
**Goal**: The project builds and runs locally, the database schema is correct, and the timezone strategy is locked in before any feature code is written.
**Depends on**: Nothing (first phase)
**Requirements**: CAL-03
**Success Criteria** (what must be TRUE):
  1. The application builds and starts locally without errors.
  2. The Prisma schema defines a Booking model with a status enum (PENDING, APPROVED, DECLINED, CANCELLED), a unique constraint on (date, start_time) to prevent double-booking, and UTC timestamps throughout.
  3. All times stored in the database are UTC; any time displayed anywhere in the application is converted to Brussels timezone (CET/CEST) with an explicit timezone label.
**Plans**: 2 plans
Plans:
- [x] 01-01-PLAN.md - Scaffold Next.js and configure Prisma 7 with SQLite
- [x] 01-02-PLAN.md - Define Booking schema and timezone utilities

### Phase 2: Calendar and Booking
**Goal**: A prospect can browse the room's availability and complete a booking by entering company and contact details, with pricing and the cancellation policy visible throughout.
**Depends on**: Phase 1
**Requirements**: CAL-01, CAL-02, BOOK-01, BOOK-02, BOOK-03, BOOK-04, BOOK-05, BOOK-06, BOOK-07, BOOK-08
**Success Criteria** (what must be TRUE):
  1. A prospect lands on a weekly calendar and sees which time blocks are available and which are taken, with the view anchored to Brussels timezone.
  2. A prospect can select a slot starting on the hour or half-hour, with a minimum duration of 60 minutes and duration increments of 30 minutes; the room is bookable from 9am to 8pm every day of the week.
  3. The price per hour (EUR 10 excl. VAT) is visible on the calendar and in the booking form, and the total cost for the selected duration is calculated and shown before submission.
  4. A prospect fills in company name, VAT number, first name, last name, email, and phone, reviews the 24h cancellation policy, and submits the booking successfully; the booking appears on the calendar as pending.
**Plans**: 3 plans
Plans:
- [ ] 02-01-PLAN.md - Calendar infrastructure (react-big-calendar, pricing, bookings fetch)
- [ ] 02-02-PLAN.md - Booking form and validation (Zod schema, React Hook Form, shadcn/ui)
- [ ] 02-03-PLAN.md - Integration and Server Action (createBooking, main page)

### Phase 3: Notifications
**Goal**: Every booking state change triggers the correct email to the correct people, and the email layer is decoupled from booking logic so that email failures do not break bookings.
**Depends on**: Phase 2
**Requirements**: NOTIF-01, NOTIF-02, NOTIF-03, NOTIF-04, NOTIF-05
**Success Criteria** (what must be TRUE):
  1. Immediately after a booking is submitted, the client receives an email that unambiguously states the booking is pending approval (not confirmed).
  2. Immediately after a booking is submitted, the operator receives an alert email with the booking details.
  3. When a booking is approved, the client receives an approval email containing a secure cancellation link.
  4. When a booking is declined, the client receives a decline notification email.
  5. The operator is CC'd on every email sent to a client.
**Plans**: TBD

### Phase 4: Backoffice
**Goal**: The operator can log in to a protected dashboard, see every booking and its current status, and approve or decline pending bookings -- with the resulting notification emails dispatched automatically.
**Depends on**: Phase 3
**Requirements**: BACK-01, BACK-02, BACK-03, BACK-04
**Success Criteria** (what must be TRUE):
  1. The backoffice login page requires a password and is rate-limited against brute-force attempts.
  2. Once logged in, the operator sees a list of all bookings showing status, date, time, company name, and contact details.
  3. The operator can approve a pending booking from the dashboard; doing so changes the status to APPROVED and sends the client the approval email (with cancellation link, operator CC'd).
  4. The operator can decline a pending booking from the dashboard; doing so changes the status to DECLINED and sends the client the decline email (operator CC'd).
**Plans**: TBD

### Phase 5: Cancellation
**Goal**: A client can cancel their own booking via a secure link in their email, without needing an account, and the cancellation is enforced correctly against the 24h policy.
**Depends on**: Phase 4
**Requirements**: CANCEL-01, CANCEL-02, CANCEL-03, CANCEL-04
**Success Criteria** (what must be TRUE):
  1. The cancellation link in the client email leads to a dedicated page; clicking it does not cancel the booking until the client explicitly confirms.
  2. If the booking is less than 24 hours away, the cancellation page rejects the request and explains why.
  3. After a successful cancellation, the client receives a confirmation email that includes a link back to the booking page so they can rebook.
  4. A cancelled slot reappears as available on the public calendar immediately.
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 2/2 | Complete | 2026-02-04 |
| 2. Calendar and Booking | 0/3 | Not started | - |
| 3. Notifications | 0/TBD | Not started | - |
| 4. Backoffice | 0/TBD | Not started | - |
| 5. Cancellation | 0/TBD | Not started | - |

---
*Roadmap created: 2026-02-04*
*Last updated: 2026-02-05 after Phase 2 planning*
