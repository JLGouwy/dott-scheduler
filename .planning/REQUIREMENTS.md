# Requirements: Dott Meeting Room Scheduler

**Defined:** 2026-02-04
**Core Value:** Anyone can book the meeting room online and the team can manage approvals

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Calendar

- [ ] **CAL-01**: Prospect can view weekly calendar showing available/unavailable slots
- [ ] **CAL-02**: Calendar displays pricing (€10/hour excl. VAT)
- [ ] **CAL-03**: Calendar operates in Brussels timezone (CET/CEST)

### Booking

- [ ] **BOOK-01**: Prospect can select a time slot (start time on hour or half-hour)
- [ ] **BOOK-02**: Minimum booking duration is 60 minutes
- [ ] **BOOK-03**: Booking duration increments are 30 minutes (1h, 1h30, 2h, etc.)
- [ ] **BOOK-04**: Room available for booking 9am-8pm, 7 days a week
- [ ] **BOOK-05**: Prospect enters company details: company name, VAT number
- [ ] **BOOK-06**: Prospect enters contact details: first name, last name, email, phone
- [ ] **BOOK-07**: Total price is calculated and displayed before submission
- [ ] **BOOK-08**: 24h cancellation policy is displayed during booking flow

### Notifications

- [ ] **NOTIF-01**: Client receives "pending approval" email after booking submission
- [ ] **NOTIF-02**: Team receives email alert when new booking is submitted
- [ ] **NOTIF-03**: Client receives email when booking is approved (with cancellation link)
- [ ] **NOTIF-04**: Client receives email when booking is declined
- [ ] **NOTIF-05**: Team is CC'd on all emails sent to clients

### Backoffice

- [ ] **BACK-01**: Backoffice is protected by password
- [ ] **BACK-02**: Operator can view all bookings with status, date, time, company, contact
- [ ] **BACK-03**: Operator can approve pending bookings
- [ ] **BACK-04**: Operator can decline pending bookings

### Cancellation

- [ ] **CANCEL-01**: Confirmation email contains secure cancellation link
- [ ] **CANCEL-02**: Cancellation page requires confirmation before processing
- [ ] **CANCEL-03**: Client receives cancellation confirmation email with link to rebook
- [ ] **CANCEL-04**: Cancellation is blocked if less than 24 hours before slot

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Backoffice Enhancements

- **BACK-05**: Operator can add decline reason (message sent to client)
- **BACK-06**: Monthly invoice report (export approved bookings for billing)

### Notifications Enhancements

- **NOTIF-06**: Reminder email 24h before booking

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| User accounts | Keep v1 simple; collect details per booking |
| Online payment | Invoices sent end of month; no payment integration |
| Self-service modification | Cancel and rebook instead |
| Multiple rooms | Single meeting room only |
| Recurring bookings | Adds complexity; book individually |
| Mobile app | Web-first approach |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CAL-01 | Phase 2 - Calendar and Booking | Pending |
| CAL-02 | Phase 2 - Calendar and Booking | Pending |
| CAL-03 | Phase 1 - Foundation | Pending |
| BOOK-01 | Phase 2 - Calendar and Booking | Pending |
| BOOK-02 | Phase 2 - Calendar and Booking | Pending |
| BOOK-03 | Phase 2 - Calendar and Booking | Pending |
| BOOK-04 | Phase 2 - Calendar and Booking | Pending |
| BOOK-05 | Phase 2 - Calendar and Booking | Pending |
| BOOK-06 | Phase 2 - Calendar and Booking | Pending |
| BOOK-07 | Phase 2 - Calendar and Booking | Pending |
| BOOK-08 | Phase 2 - Calendar and Booking | Pending |
| NOTIF-01 | Phase 3 - Notifications | Pending |
| NOTIF-02 | Phase 3 - Notifications | Pending |
| NOTIF-03 | Phase 3 - Notifications | Pending |
| NOTIF-04 | Phase 3 - Notifications | Pending |
| NOTIF-05 | Phase 3 - Notifications | Pending |
| BACK-01 | Phase 4 - Backoffice | Pending |
| BACK-02 | Phase 4 - Backoffice | Pending |
| BACK-03 | Phase 4 - Backoffice | Pending |
| BACK-04 | Phase 4 - Backoffice | Pending |
| CANCEL-01 | Phase 5 - Cancellation | Pending |
| CANCEL-02 | Phase 5 - Cancellation | Pending |
| CANCEL-03 | Phase 5 - Cancellation | Pending |
| CANCEL-04 | Phase 5 - Cancellation | Pending |

**Coverage:**
- v1 requirements: 24 total
- Mapped to phases: 24
- Unmapped: 0

---
*Requirements defined: 2026-02-04*
*Last updated: 2026-02-04 after roadmap creation -- traceability populated*
