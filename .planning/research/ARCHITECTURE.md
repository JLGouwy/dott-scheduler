# Architecture Research

**Domain:** Meeting room booking system (coworking space, single room)
**Researched:** 2026-02-04
**Confidence:** MEDIUM — state-machine lifecycle and event-driven notification patterns confirmed across multiple independent sources; direct WebFetch verification blocked (403s on primary articles), so confidence rests on convergent WebSearch evidence rather than single-source deep reads.

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Public-Facing Layer                     │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ Calendar UI  │  │  Booking Form│  │ Cancellation Page│   │
│  │ (slot view)  │  │  (+ details) │  │ (token-based)    │   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘   │
│         │                 │                   │              │
├─────────┴─────────────────┴───────────────────┴─────────────┤
│                      API / Business Logic                    │
├─────────────────────────────────────────────────────────────┤
│  ┌────────────┐  ┌────────────┐  ┌──────────┐  ┌─────────┐  │
│  │ Booking    │  │Notification│  │Approval  │  │Invoice  │  │
│  │ Service    │  │ Service    │  │ Service  │  │ Service │  │
│  └─────┬──────┘  └─────┬──────┘  └─────┬────┘  └────┬────┘  │
│        │               │               │            │        │
├────────┴───────────────┴───────────────┴────────────┴───────┤
│                      Data / Storage Layer                    │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  Bookings DB │  │  Email       │  │  Secure Tokens   │   │
│  │  (slots +    │  │  Provider    │  │  Store           │   │
│  │   companies) │  │  (SMTP/API)  │  │  (cancel links)  │   │
│  └──────────────┘  └──────────────┘  └──────────────────┘   │
├─────────────────────────────────────────────────────────────┤
│                   Password-Protected Backoffice              │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Admin Dashboard (pending / approved / declined)     │   │
│  │  Approve / Decline actions → trigger notifications   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Calendar UI | Display available/unavailable time slots for the single room; read-only view of booking state | Server-rendered or SPA page; pulls slot data from Booking Service |
| Booking Form | Collect date/time selection plus company details (name, contact, notes) for invoicing; submit booking request | HTML form posting to Booking Service; no auth required |
| Cancellation Page | Allow the booker to cancel their own reservation via a time-limited, signed token in the email link | Validates token, updates booking status, triggers notification |
| Booking Service | Core CRUD for reservations; enforces availability (no double-booking); manages booking lifecycle state | Single source of truth for room state; uses DB-level constraints or row lock to prevent conflicts |
| Notification Service | Sends transactional emails at each lifecycle event (submitted, approved, declined, cancelled) | Thin wrapper around an SMTP relay or transactional email API (e.g. SendGrid, AWS SES, Resend); triggered by Booking Service state transitions |
| Approval Service | Exposes approve/decline actions to the backoffice; transitions booking state and triggers the appropriate notification | State-machine guard: only PENDING bookings can be approved or declined |
| Invoice Service | Generates monthly invoices per company, aggregating all approved bookings at the configured hourly rate | Runs on-demand or on schedule; reads approved bookings from DB, produces PDF or similar |
| Admin Dashboard | Password-protected backoffice; shows pending bookings for review; surfaces approve/decline actions | Separate route or subdomain behind session/basic auth; reads and writes via the same Booking Service API |
| Secure Tokens Store | Issues and validates short-lived signed tokens embedded in cancellation (and optionally confirmation) email links | JWT or HMAC-signed opaque tokens with expiry; no user session required |

---

## Recommended Project Structure

```
src/
├── pages/                  # Route-level pages (public + admin)
│   ├── index/              # Calendar view (public)
│   ├── book/               # Booking form (public)
│   ├── cancel/             # Token-validated cancellation page (public)
│   └── admin/              # Password-protected backoffice
│       └── dashboard/      # Pending / approved / declined list + actions
├── api/                    # Backend route handlers (or serverless functions)
│   ├── bookings/           # CRUD endpoints: POST (create), GET (list/availability)
│   ├── bookings/[id]/      # Single booking: GET, PATCH (approve/decline/cancel)
│   ├── cancel/             # Token-validation endpoint for email-link cancellation
│   └── invoices/           # Invoice generation endpoint (admin-only)
├── services/               # Business logic, decoupled from route layer
│   ├── booking.service.ts  # Lifecycle logic, availability check, state transitions
│   ├── notification.service.ts  # Email dispatch (wraps SMTP/API provider)
│   ├── invoice.service.ts  # Monthly invoice aggregation and PDF generation
│   └── token.service.ts    # Sign / verify cancellation tokens
├── middleware/             # Auth middleware for admin routes; token validation
├── models/                 # Data models / schema definitions (Booking, Company)
├── db/                     # Database connection, migrations, seed
└── config/                 # Environment variables, email settings, pricing
```

### Structure Rationale

- **pages/ split by audience:** Public routes (calendar, booking form, cancellation) and admin routes are co-located but separated at the directory level, making it straightforward to apply auth middleware exclusively to `admin/` without a separate application.
- **services/ as the logic boundary:** All business rules live in services, not in route handlers. This is the single place that enforces state-machine transitions and availability invariants. Route handlers are thin: parse input, call service, return response.
- **token.service.ts isolated:** Cancellation tokens are security-sensitive. Isolating signing and verification logic makes it auditable and replaceable without touching the rest of the system.
- **No auth module for end users:** There are no user accounts. The only authentication surface is the admin dashboard. This keeps the public-facing surface minimal and eliminates an entire class of credential-management complexity.

---

## Architectural Patterns

### Pattern 1: Booking Lifecycle as a State Machine

**What:** Model each booking as an explicit state machine with a fixed set of states and allowed transitions. States: `PENDING` -> `APPROVED` -> (terminal). States: `PENDING` -> `DECLINED` -> (terminal). States: `PENDING` or `APPROVED` -> `CANCELLED` -> (terminal). Each transition triggers exactly one notification event.

**When to use:** Whenever a booking requires human review before it takes effect. The approval step is the key reason this project needs a state machine rather than a simple "book and confirm" flow.

**Trade-offs:** Adds one layer of indirection versus auto-confirm systems. For this project that indirection is the feature, not overhead. It also makes the system auditable by default — every booking has a clear history of what happened and when.

**Example:**
```typescript
type BookingStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'CANCELLED';

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING:   ['APPROVED', 'DECLINED', 'CANCELLED'],
  APPROVED:  ['CANCELLED'],
  DECLINED:  [],           // terminal
  CANCELLED: [],           // terminal
};

function transitionBooking(booking: Booking, target: BookingStatus): Booking {
  if (!ALLOWED_TRANSITIONS[booking.status].includes(target)) {
    throw new InvalidTransitionError(booking.status, target);
  }
  return { ...booking, status: target, updatedAt: new Date() };
}
```

### Pattern 2: Observer / Event-Driven Notifications

**What:** Booking Service does not call the email provider directly. Instead, each state transition emits a logical event (e.g. `booking.approved`). Notification Service subscribes to these events and maps them to concrete email templates. This is the Observer pattern applied at the service boundary.

**When to use:** Whenever notifications must fire on state changes without coupling the core booking logic to email implementation details. Confirmed as the standard pattern across multiple booking system designs (see Sources).

**Trade-offs:** In a small system, "subscribing" can be as lightweight as a synchronous function call after the DB write rather than a full message queue. A message queue (Kafka, RabbitMQ) becomes worthwhile only if email delivery latency would block the booking response or if volume is high. For a single coworking room, synchronous dispatch is fine at launch; extract to a queue if you add rooms or hit email API rate limits.

**Example:**
```typescript
// After state transition in Booking Service:
await bookingService.updateStatus(bookingId, 'APPROVED');
await notificationService.dispatch('booking.approved', { bookingId });

// Notification Service maps event -> template:
const TEMPLATES: Record<string, string> = {
  'booking.submitted': 'email/submitted.mjml',
  'booking.approved':  'email/approved.mjml',
  'booking.declined':  'email/declined.mjml',
  'booking.cancelled': 'email/cancelled.mjml',
};
```

### Pattern 3: Token-Based Stateless Cancellation

**What:** When a booking is created (or approved), the system generates a signed, time-limited token encoding the booking ID. This token is embedded in a cancellation link sent via email. When the user clicks the link, the token is validated server-side — no login, no session, no user account needed.

**When to use:** Any system that must allow end-users to take actions on their own bookings without requiring accounts. This is the standard pattern for "magic link" flows (password reset, unsubscribe, cancellation) across the web.

**Trade-offs:** Tokens expire, so very old cancellation links stop working. This is acceptable and even desirable for this domain (you should not be able to cancel a booking hours before the meeting via a stale link). Token revocation (e.g. marking a token as used after first click) adds a small DB check but prevents replay attacks.

---

## Data Flow

### Request Flow: New Booking Submission

```
User fills Booking Form (date, time, company details)
    ↓
POST /api/bookings
    ↓
Booking Service:
  1. Validate input (dates in future, slot not taken)
  2. Acquire row lock or check DB unique constraint on slot        ← prevents double-booking
  3. Insert booking with status = PENDING
  4. Generate cancellation token, attach to booking record
    ↓
Notification Service:
  5. Dispatch 'booking.submitted' email to the booker              ← includes cancellation link
  6. Dispatch 'booking.submitted' email to admin                   ← alerts operator
    ↓
Response: 201 Created (confirmation page rendered)
```

### Request Flow: Admin Approval

```
Admin views Dashboard → sees PENDING bookings
Admin clicks "Approve"
    ↓
PATCH /api/bookings/:id  { status: 'APPROVED' }   (admin session required)
    ↓
Approval Service:
  1. Validate transition (PENDING -> APPROVED is legal)
  2. Update booking status + timestamp
    ↓
Notification Service:
  3. Dispatch 'booking.approved' email to the booker              ← confirmation with details
    ↓
Response: 200 OK (dashboard refreshes)
```

### Request Flow: Email-Link Cancellation

```
User clicks cancellation link in email
    ↓
GET /cancel?token=<signed-token>
    ↓
Token Service:
  1. Verify signature, check expiry, check not already used
    ↓
Booking Service:
  2. Validate transition (PENDING or APPROVED -> CANCELLED is legal)
  3. Update booking status
  4. Mark token as consumed
    ↓
Notification Service:
  5. Dispatch 'booking.cancelled' email to the booker
  6. Dispatch 'booking.cancelled' email to admin                  ← operator aware
    ↓
Response: Cancellation confirmation page rendered
```

### Request Flow: Monthly Invoice Generation

```
Admin navigates to invoices section (or system runs on schedule)
    ↓
GET /api/invoices?month=2026-02                                   (admin session required)
    ↓
Invoice Service:
  1. Query all APPROVED bookings in the target month, grouped by company
  2. Calculate total hours × €10/hour per company
  3. Generate invoice document (PDF)
    ↓
Response: PDF download (or email to company — future enhancement)
```

### Key Data Flows Summary

1. **Booking submission -> pending notification -> admin review -> approval notification:** The core happy path. Data moves: form -> DB -> email (two recipients). The admin dashboard is a read view over the same booking records.
2. **Cancellation via email link:** Data moves: email link click -> token validation -> DB update -> email (two recipients). No session involved at any point.
3. **Invoice generation:** A read-only aggregation path. Pulls approved bookings for a time window, groups by company, applies the fixed rate. No writes to booking records.

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-1k users (current target) | Monolithic backend is fine. Single database. Synchronous email dispatch. No cache layer needed. SQLite or a lightweight Postgres instance handles load with zero tuning. |
| 1k-100k users | Extract email dispatch to async queue (e.g. a job worker with a queue table) to avoid blocking HTTP responses on SMTP latency. Add a read-through cache for the calendar/availability endpoint. Consider multi-room support — the state machine and DB schema do not need to change, just add a `room_id` foreign key. |
| 100k+ users | This is a single coworking room. If you are at 100k users for one room, the bottleneck is the room, not the software. At this point you are a product company, not a side project — split into microservices, add a proper message broker, and partition bookings by time range. |

### Scaling Priorities

1. **First bottleneck: email latency.** SMTP calls are the slowest synchronous step. If booking form submissions feel slow, move email dispatch to a background job. Everything else in the system is fast (DB writes for a single room are sub-millisecond).
2. **Second bottleneck: availability reads.** If the calendar page becomes slow under load, cache the slot-availability result with a short TTL (seconds, not minutes — bookings can change fast). Invalidate on any booking state change.

---

## Anti-Patterns

### Anti-Pattern 1: Auto-Confirm Without Approval Step

**What people do:** Treat the booking as confirmed the moment the form is submitted, skip the admin review step, and add approval as an afterthought.

**Why it's wrong:** The project explicitly requires an approval workflow. Auto-confirm bakes in the assumption that all bookings are valid, which means you cannot enforce capacity rules, company vetting, or conflict resolution by a human. Retrofitting approval into an auto-confirm system requires rewriting the notification flow and user expectations.

**Do this instead:** Make PENDING the default and only initial state. The calendar should reflect pending bookings as "tentative" or simply not show them as available until approved. This keeps the state machine clean from day one.

### Anti-Pattern 2: Coupling Email Delivery to Booking Logic

**What people do:** Call `sendEmail()` directly inside the function that updates the booking record, in the same transaction or the same synchronous code path.

**Why it's wrong:** If the email provider is down or slow, the entire booking flow degrades. If the DB write succeeds but the email fails, you have a silent gap — the booking exists but nobody was notified. This is the most common source of "where is my confirmation email?" bugs in booking systems.

**Do this instead:** Use the Observer / event-driven pattern (Pattern 2 above). The booking service writes to the DB and emits an event. The notification service handles the email independently. If email fails, the booking is still valid and the notification can be retried without re-running business logic.

### Anti-Pattern 3: Storing Cancellation Tokens in Client State

**What people do:** Embed the booking ID directly in the cancellation URL with no server-side validation, or store a cancel token in localStorage/cookies.

**Why it's wrong:** A bare booking ID in a URL lets anyone who guesses or intercepts the ID cancel any booking. Cookies/localStorage require the user to be on the same device and browser, breaking the "click link in email" flow entirely.

**Do this instead:** Generate a server-signed token (JWT or HMAC) that encodes the booking ID plus an expiry. Validate it server-side on every cancellation request. Single-use: mark the token as consumed after first successful use.

### Anti-Pattern 4: Building a Full Auth System for End Users

**What people do:** Add user registration, password management, and session handling for the people making bookings, because "that's what booking systems have."

**Why it's wrong:** The project constraints say no user accounts. Every line of auth code you write for end users is code that can have security bugs, that needs password-reset flows, that adds complexity to the booking form, and that creates a barrier to conversion. For a single coworking room with email-based cancellation, it is pure overhead.

**Do this instead:** Keep the public surface completely stateless. The only authentication surface is the admin dashboard. Use a simple mechanism (HTTP basic auth, a single-user session, or a password-protected route) scoped exclusively to admin routes.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Email provider (SendGrid / AWS SES / Resend / SMTP relay) | HTTP API or SMTP; called by Notification Service | The single most important external dependency. Choose a provider with good deliverability and a free tier that covers low-volume transactional email. Wrap in an abstraction so the provider can be swapped without changing notification logic. |
| PDF generation (for invoices) | In-process library (e.g. jsPDF, Puppeteer, or a server-side renderer) | Only needed at invoice time, not on the hot path. A lightweight HTML-to-PDF approach avoids a heavy dependency. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Calendar UI <-> Booking Service | HTTP GET (availability query) | Read-only. Can be cached aggressively with short TTL. |
| Booking Form <-> Booking Service | HTTP POST (create booking) | Write path. Returns synchronously after DB insert; email dispatch happens after. |
| Cancellation Page <-> Token Service + Booking Service | HTTP GET (validate token) then HTTP PATCH (cancel) | Two-step but can be collapsed into a single endpoint that does both atomically. |
| Admin Dashboard <-> Booking Service + Approval Service | HTTP GET (list) / PATCH (approve/decline) | Behind auth middleware. Same API as the public booking endpoints, just with different permissions. |
| Booking Service <-> Notification Service | In-process function call (at current scale) | Upgrade to a message queue if email latency becomes a problem. See Scaling Priorities. |
| Invoice Service <-> Booking DB | Direct DB read | Admin-only, low-frequency. No caching needed. |

---

## Build Order Implications

The component boundaries above imply a natural build order driven by data dependencies. Build in this sequence to avoid dead-end work:

1. **Data model + DB schema** — Everything else reads or writes bookings. Define the Booking record (with status field and slot representation) first. Nothing else can be built or tested without it.
2. **Booking Service (core logic)** — Availability check, create booking, state transitions. This is the single most critical piece. All other components are thin wrappers around its state.
3. **Calendar UI** — Reads availability from Booking Service. Can be built and tested against a mostly-empty DB once the read endpoint exists.
4. **Booking Form + submission** — Writes to Booking Service. Needs the DB and the create endpoint. Does NOT need email to work (email can be a no-op stub at this stage).
5. **Notification Service + email integration** — Plugs into the state transitions already wired in step 2. Can be developed in isolation against a test email account and integrated last.
6. **Admin Dashboard + Approval Service** — Reads the same booking data as the calendar. Adds the approve/decline write path. Needs auth middleware but is otherwise straightforward once Booking Service is stable.
7. **Cancellation flow (token + page)** — Depends on Notification Service (the link has to arrive in an email) and Booking Service (the cancel transition). Build after both are working end-to-end.
8. **Invoice Service** — Lowest priority; it is a read-aggregation path that runs infrequently. Build last, after the booking lifecycle is fully exercised and tested.

---

## Sources

- [Low level Design: Meeting Scheduler](https://medium.com/@sumashreyatv/building-a-low-level-design-for-meeting-room-scheduler-2f461639d0db) — Observer pattern for notifications, state-machine booking lifecycle (MEDIUM confidence: WebSearch summary, direct fetch blocked)
- [System Design with Meta Senior Eng: Design Meeting Room Booking System](https://medium.com/@bugfreeai/system-design-with-meta-senior-eng-design-meeting-room-booking-system-780675db8d08) — Concurrency control, component decomposition (MEDIUM confidence: WebSearch summary, direct fetch blocked)
- [Conference Room Booking System Design Guide](https://bugfree.ai/system-design/conference-room-booking) — Strategy pattern for room selection, lock-based concurrency (MEDIUM confidence: WebSearch summary, direct fetch blocked)
- [Architecture Patterns For Booking Management Platform](https://medium.com/tuimm/architecture-patterns-for-booking-management-platform-53499c1e815e) — Unified API for front + back office, event-driven architecture for approval workflows (MEDIUM confidence: WebSearch summary, direct fetch blocked)
- [Solving Double Booking at Scale](https://itnext.io/solving-double-booking-at-scale-system-design-patterns-from-top-tech-companies-4c5a3311d8ea) — Pessimistic locking, optimistic locking, distributed lock patterns (MEDIUM confidence: WebSearch summary, direct fetch blocked)
- [Design Hotel Booking System: Step-by-Step Guide](https://www.systemdesignhandbook.com/guides/design-hotel-booking-system/) — End-to-end booking system architecture, microservices decomposition (MEDIUM confidence: WebSearch summary)
- [Coworks Booking Software](https://www.coworks.com/booking-software-for-coworking-space-equipment) — Customizable notification emails, coworking-specific booking patterns (MEDIUM confidence: WebSearch summary)
- [CozyCal Coworking Scheduling](https://www.cozycal.com/businesses/coworking-space-scheduling-software) — Intake forms, white-label email, calendar sync for coworking (MEDIUM confidence: WebSearch summary)
- [Design Patterns for Approval Processes](https://dl.acm.org/doi/fullHtml/10.1145/3628034.3628035) — Academic treatment of approval workflow patterns including 4-Eyes Principle; state-machine approval states (Draft -> Review -> Approved/Rejected) (MEDIUM confidence: referenced in WebSearch, academic source)

---

*Architecture research for: dott-scheduler — meeting room booking system for coworking space*
*Researched: 2026-02-04*
