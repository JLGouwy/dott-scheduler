# Project Research Summary

**Project:** dott-scheduler
**Domain:** Meeting room booking system — single-room coworking space, no user accounts, invoice-based billing
**Researched:** 2026-02-04
**Confidence:** MEDIUM-HIGH (stack verified against official releases; features and pitfalls cross-referenced across 10+ sources; architecture patterns convergent but not deep-fetched)

---

## Executive Summary

dott-scheduler is a single-room meeting room booking system for a coworking space. It is not a scheduling platform, a SaaS product, or a multi-tenant system. It is a small, focused tool with one job: let people book a room, let the operator approve or decline, and keep everyone informed via email. The entire product lives in one Next.js application — a public-facing calendar and booking form, a password-protected backoffice for the operator, and an email notification layer that stitches the two together. The correct way to build this is as a monolith. Any instinct to split it into microservices, add a message broker, or build a user-account system is over-engineering for the actual load and complexity involved.

The recommended stack is deliberate and minimal: Next.js 16 with App Router as the single framework, SQLite (via Prisma 7 with better-sqlite3) as the database — no server, no connection string, no cloud bill — and better-auth for the one login page the operator uses. The calendar UI should be react-big-calendar, not a date picker. The email layer is Resend plus React Email. Every technology in this stack was chosen because it eliminates a class of complexity that a single-room booking system does not need. The stack has clear upgrade paths documented for the moment the constraints change (multi-room, payments, multi-user admin), but those upgrades should not happen until the constraints actually change.

The three risks that matter are: (1) double-booking via a race condition on slot writes — this must be solved at the data-model level with a unique constraint and a serialised transaction, not bolted on later; (2) cancellation tokens that are guessable or never expire — the token design is a security boundary, not an implementation detail; and (3) premature confirmation emails that tell users their booking is confirmed before the operator has reviewed it — the state machine (PENDING first, always) and the email templates must be designed together before any code is written. Everything else in the pitfalls list is real but secondary to these three.

---

## Key Findings

### Recommended Stack

The stack is a single Next.js 16 monolith. There is no reason to split the public site and the backoffice into separate applications — they share the same database and the same business logic. Next.js App Router with Server Components handles both the public calendar (where server-rendered HTML is the right choice for initial load) and the backoffice dashboard (where interactivity is limited to approve/decline buttons). Turbopack is stable and default; do not reach for webpack.

The database is SQLite. For a single room with low concurrency, a file on disk is the correct choice. It eliminates infrastructure entirely. Prisma 7 with `@prisma/adapter-better-sqlite3` gives type-safe queries, declarative migrations, and a clear path to PostgreSQL if the project ever needs it — the Prisma schema stays identical, only the datasource and adapter change.

**Core technologies:**
- Next.js 16.1.6: full-stack framework covering pages, API routes, and SSR — single repo for public and backoffice
- React 19.2 (via Next.js): UI runtime with stable React Compiler; zero manual memoisation needed
- TypeScript 5.9.x: type safety across the stack; catches booking-logic bugs (slot overlaps, date comparisons) at compile time
- Tailwind CSS 4.1.18 + shadcn/ui: styling and accessible component primitives; no config-file overhead in v4
- Prisma 7.3.0 + SQLite (better-sqlite3 12.4.1): type-safe ORM with migrations on a zero-infrastructure database
- better-auth 1.4.18: email/password session auth for the single operator login; ships rate-limiting and password policies out of the box
- Resend SDK 6.9.1 + React Email 5.2.5: transactional email with developer-first API; 100 emails/day free tier is permanent and sufficient
- react-big-calendar 1.19.4 + date-fns 4.x: event-calendar view (time-block grid), not a date picker; the right shape for "which hours are free today"
- React Hook Form 7.71.1 + Zod 4.3.6: form state and shared client/server validation; same Zod schema on both sides

**Critical version notes:** Prisma 7 requires Node.js 20.19+. Zod 4 is a major version — do not mix with Zod 3 schemas. better-auth requires the `nextCookies` plugin to set cookies in Server Actions. Do not use Lucia v3 (deprecated March 2025). Do not use Moment.js. Do not use the Pages Router.

### Expected Features

The feature set is small and tightly scoped. The product has one happy path: user sees the calendar, picks a slot, fills in company details, submits, gets a "pending" email with a cancellation link, operator gets notified, operator approves or declines, user gets the outcome via email. Everything else is secondary.

**Must have (table stakes):**
- Calendar view with real-time availability — the entry point; without this there is no product
- Booking form collecting company name and contact details — the revenue-generating action; keep it minimal
- Email confirmation to user on submission — must say "pending approval," never "confirmed"
- Email notification to operator on submission — the trigger that makes the backoffice useful
- Password-protected backoffice with pending queue and one-click approve/decline — the operator's workspace
- Approval/decline email to user — closes the booking lifecycle loop; decline must include an optional reason
- Cancellation via signed token link in the confirmation email — self-service undo without an account

**Should have (competitive differentiators):**
- Frictionless no-account booking — a deliberate product decision; lean into it as a feature, not a limitation
- Transparent pricing displayed on the calendar and in the booking form — single price point, trivial to implement, builds trust
- Clear "what happens next" messaging in the confirmation email — one line of copy; reduces operator inbox noise
- Booking summary email to operator on submission — mirrors the user confirmation; keeps the operator informed without polling

**Defer (v2+):**
- Recurring bookings — adds form complexity that exceeds the value at low volume
- Multi-room support — single room is the constraint; revisit when it changes
- Online payment / Stripe — the operator invoices at end of month; payment flow does not match the billing model
- SMS notifications, multi-language support, AI scheduling — all premature at this scale

### Architecture Approach

The architecture is a layered monolith inside a single Next.js app. Public routes (calendar, booking form, cancellation) and admin routes (dashboard, approve/decline) live in the same codebase, separated at the directory level so that auth middleware applies only to `/backoffice`. Business logic lives in a `services/` layer — not in route handlers. Route handlers are thin: parse input, call service, return response. This keeps the booking state machine, notification dispatch, and token management auditable and testable independently of the HTTP layer.

**Major components:**
1. Booking Service — core CRUD, availability enforcement, state-machine transitions; the single source of truth for room state; every other component is a thin wrapper around this
2. Notification Service — event-driven email dispatch; triggered by Booking Service state transitions via a logical event (e.g. `booking.approved`); wraps Resend; decoupled from booking logic so email failures do not break bookings
3. Token Service — signs and verifies cancellation tokens; isolated because it is a security boundary; tokens are single-use, time-limited, HMAC-signed
4. Calendar UI — server-rendered read view of slot availability; pulls data from Booking Service; must distinguish PENDING from APPROVED visually
5. Admin Dashboard — password-protected; reads and writes via the same Booking Service API as the public routes; adds the approve/decline write path behind auth middleware
6. Invoice Service — lowest priority; read-aggregation path that runs infrequently; queries APPROVED bookings for a month, groups by company, applies the stored per-booking price

**Build order (from ARCHITECTURE.md, confirmed by dependency analysis):**
Data model and DB schema first. Booking Service second. Calendar UI third. Booking form and submission fourth. Notification Service and email integration fifth. Admin dashboard and approval sixth. Cancellation flow seventh. Invoice Service last.

### Critical Pitfalls

1. **Race condition on the last available slot (double booking)** — The check-then-act pattern kills single-room systems because there is no fallback room. Prevention: unique constraint on (date, slot) in the schema; wrap availability check and INSERT in a single serialised transaction. This must be in the data model from day one. Adding it later requires a schema migration.

2. **Cancellation tokens that are guessable or never expire** — Without user accounts, the cancellation link IS the authentication mechanism. Prevention: cryptographically sign the token (HMAC or short-lived JWT) with a server secret; embed an expiry timestamp; mark as consumed (single-use) in the database after first use; rate-limit the cancellation endpoint. The token design must be decided before any cancellation emails are sent.

3. **Premature confirmation email** — Sending "Your booking is confirmed!" on submission, before approval, is the most common approval-workflow mistake across booking platforms. Prevention: the first email must unambiguously say "pending approval." Distinct templates for PENDING, APPROVED, DECLINED. The state machine and email templates must be designed together, before code.

4. **Shared backoffice password with no rate-limiting** — A single password with no failed-attempt counter is trivially brute-forceable. Prevention: rate-limit the login endpoint (better-auth ships this); use a strong randomly generated password; design the schema for multiple operator accounts from the start even if only one is created at launch.

5. **Timezone and date boundary bugs** — Storing times as naive local strings or assuming all users share the server's timezone is fatal when a remote user or a differently-hosted server is in play. Prevention: define the coworking space's timezone once in config; store all times as UTC; display in the configured local timezone with an explicit label everywhere — form, calendar, and emails.

---

## Implications for Roadmap

Based on the combined research, the natural phase structure follows the dependency graph identified in ARCHITECTURE.md and confirmed by the feature dependencies in FEATURES.md. The groupings are driven by what must exist before what can be built, and by which pitfalls must be locked in at each stage.

### Phase 1: Foundation — Data Model, DB, and Project Setup

**Rationale:** Everything else reads or writes bookings. The data model is the single decision that is most costly to change later. The timezone strategy, the unique constraint preventing double-booking, and the status field that enables the state machine must all be decided here. Prisma migrations make this the natural starting point.
**Delivers:** Prisma schema (Booking, Company models with status enum, slot unique constraint, UTC timestamps), working database, project scaffolding (Next.js 16, Tailwind, shadcn/ui, ESLint)
**Addresses:** No user-facing features yet, but locks in the data model that every P1 feature depends on
**Avoids:** Race condition pitfall (unique constraint baked in from day one); timezone pitfall (UTC-first schema from day one); premature confirmation pitfall (PENDING as default status in schema)

### Phase 2: Core Booking Flow — Calendar, Form, and Submission

**Rationale:** The calendar is the entry point; the form is the action. These are the two highest-priority features and they are tightly coupled — a user must see availability before they can meaningfully choose a slot. The booking submission endpoint is the write path that enforces the serialised transaction. This phase does not need email to work; notifications can be stubbed.
**Delivers:** Calendar view (react-big-calendar with date-fns localizer, rendering slots by status), booking form (React Hook Form + Zod, collecting company details), POST /api/bookings endpoint with serialised availability check and PENDING insert
**Uses:** react-big-calendar 1.19.4, React Hook Form 7.71.1, Zod 4.3.6, Prisma client
**Implements:** Booking Service (create + availability check), Calendar UI component
**Avoids:** Race condition pitfall (transaction + unique constraint enforced at write time); premature confirmation pitfall (no confirmation email sent yet; status is PENDING)

### Phase 3: Email Infrastructure and Notifications

**Rationale:** Email is the highest-leverage shared infrastructure — confirmation to user, alert to operator, approval/decline notification, and cancellation link all route through the same mechanism. Build it once here; plug in the remaining notification events in later phases. This phase also establishes the "pending, not confirmed" messaging that prevents the premature-confirmation pitfall.
**Delivers:** Notification Service wrapping Resend, React Email templates for PENDING submission (to user) and new-booking alert (to operator), integration into the booking submission flow, SPF/DKIM validation
**Uses:** Resend SDK 6.9.1, React Email 5.2.5, Tailwind 4 in email templates
**Implements:** Notification Service, event-driven dispatch pattern (`booking.submitted` event)
**Avoids:** Premature confirmation pitfall (template explicitly says "pending approval"); email-coupling anti-pattern (Notification Service is decoupled from Booking Service)

### Phase 4: Backoffice — Auth, Dashboard, and Approval Workflow

**Rationale:** The operator cannot act on bookings until they have a dashboard and an approval mechanism. The backoffice depends on Booking Service (already built) and Notification Service (already built) — this phase adds the write path (approve/decline) and the auth layer. The state machine transitions (PENDING -> APPROVED, PENDING -> DECLINED) are already defined in the schema; this phase wires them to the UI.
**Delivers:** better-auth login page with rate-limiting, password-protected `/backoffice` dashboard showing pending/approved/declined bookings, approve/decline buttons, PATCH endpoint with state-machine guard, approval and decline email templates dispatched on transition
**Uses:** better-auth 1.4.18 with `nextCookies` plugin, auth middleware on backoffice routes
**Implements:** Approval Service, Admin Dashboard, state-machine transitions in Booking Service
**Avoids:** Shared-password pitfall (better-auth rate-limiting enabled from the start); premature-confirmation pitfall (approval email is a distinct template from the pending email)

### Phase 5: Cancellation Flow

**Rationale:** Cancellation depends on both Notification Service (the link lives in an email) and Booking Service (the CANCELLED transition). Both are stable by this point. The token design is a security boundary and must be implemented carefully — single-use, signed, time-limited.
**Delivers:** Token Service (HMAC-signed, expiry-embedded, single-use tokens), cancellation link embedded in the submission confirmation email, `/cancel` page with token validation, CANCELLED state transition, cancellation notification emails to both user and operator
**Uses:** crypto (Node.js built-in for HMAC), Prisma (token consumed flag), Notification Service
**Implements:** Token Service, cancellation page, `booking.cancelled` event dispatch
**Avoids:** Cancellation token pitfall (signed, expiring, single-use from the start); stateless-cancellation anti-pattern avoided (server-side validation required on every request)

### Phase 6: Invoice Generation and Polish

**Rationale:** Invoice Service is a read-aggregation path that runs infrequently. It is the lowest-priority component and depends on a stable set of APPROVED bookings — which requires the full booking lifecycle (phases 1-5) to be exercised and trusted. This phase also adds the polish items from the v1.x list: price display on the calendar, "what happens next" messaging, and the price snapshot at booking time that prevents invoice disputes.
**Delivers:** Invoice report view in backoffice (APPROVED bookings for a month, grouped by company, with totals), price snapshot stored at booking confirmation time, transparent pricing displayed on calendar and booking form, decline reason field in backoffice and in decline email
**Uses:** Prisma (aggregation query), PDF generation (lightweight, not on the hot path)
**Implements:** Invoice Service, price-at-booking snapshot logic
**Avoids:** Invoice price-drift pitfall (rate snapshotted at confirmation, not re-queried at invoice time)

### Phase Ordering Rationale

- Phases 1-2 are non-negotiable first: the data model is the foundation; the calendar and form are the product. Nothing else exists without them.
- Phase 3 (email) comes before Phase 4 (backoffice) because the operator notification email is what makes the backoffice useful — a pending queue no one knows about is dead code. The dependency is explicit in FEATURES.md.
- Phase 4 (backoffice + approval) comes before Phase 5 (cancellation) because cancellation is a mutation on an existing booking that has already been through the submission and notification flow. Testing cancellation meaningfully requires the full booking lifecycle to be working.
- Phase 6 (invoice + polish) is last because it is the lowest-priority feature set and because the price-snapshot logic requires confidence that the booking lifecycle is stable and correct. Snapshotting a price into a record that might be rewritten by a bug is worse than not snapshotting at all.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 5 (Cancellation):** Token security design deserves a focused spike. The choice between JWT and HMAC, the expiry window, and the single-use enforcement mechanism are security decisions with lasting consequences. One afternoon of focused design work before implementation.
- **Phase 6 (Invoice):** PDF generation library selection is undecided. The research identified the need but did not evaluate specific libraries (jsPDF vs. Puppeteer vs. html2pdf). Low stakes — this is not on the hot path — but pick the right tool before coding.

Phases with standard patterns (skip deeper research):
- **Phase 1 (Foundation):** Prisma + SQLite setup is thoroughly documented in official Prisma docs. Next.js 16 scaffolding is one command. No research needed.
- **Phase 2 (Calendar + Form):** react-big-calendar and React Hook Form are well-documented libraries with established integration patterns. shadcn/ui provides the form primitives. Standard work.
- **Phase 3 (Email):** Resend + React Email is a developer-first stack with first-class Next.js support and extensive documentation. The integration is straightforward.
- **Phase 4 (Backoffice):** better-auth with Next.js is documented in the official better-auth docs. The state-machine transitions are already defined. Standard implementation.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All versions verified against official GitHub releases. Alternatives considered and ruled out with clear rationale. Version compatibility matrix provided. Upgrade paths documented. |
| Features | MEDIUM | Cross-referenced across 10+ competitor analyses and industry feature lists. No direct user research or operator interviews — the feature set is inferred from domain conventions, not validated with the actual coworking space operator. The anti-features list is opinionated but well-reasoned for the stated constraints. |
| Architecture | MEDIUM | State-machine lifecycle and event-driven notification patterns are convergent across multiple system-design sources. However, direct deep reads of primary architecture articles were blocked (403s). The recommended structure is sound for the scale and constraints, but the sources are WebSearch summaries, not full-text verification. |
| Pitfalls | MEDIUM | Race condition, token security, and premature confirmation are well-documented failure modes across booking systems. OWASP authentication guidance is HIGH confidence. The timezone pitfall and invoice-price-drift pitfall are inferred from domain knowledge and integration-gotcha patterns rather than booking-system-specific post-mortems. |

**Overall confidence:** MEDIUM-HIGH. The stack is the most thoroughly verified area. The feature set and architecture are well-grounded in domain conventions but have not been validated with the specific operator. The pitfalls are the right ones to watch — the top 3 (double-booking, token security, premature confirmation) are industry-standard failure modes with clear prevention strategies.

### Gaps to Address

- **Operator validation:** The feature set and anti-features were derived from industry analysis, not from direct conversation with the coworking space operator. Before finalising the roadmap, confirm with the operator: (a) is the approval workflow required or would auto-confirm work? (b) is invoice-at-end-of-month the billing model, or is there any scenario where upfront payment is needed? (c) are there specific company-vetting requirements that would affect the booking form?
- **Pending vs. confirmed slot display:** The research flags that the calendar should distinguish PENDING from APPROVED slots visually, but does not prescribe the exact UX (solid vs. hatched, colour scheme, legend). This is a design decision to make during Phase 2 implementation, not a research question.
- **Soft-hold vs. open-slot policy for pending bookings:** Should a PENDING booking block the slot for other users during the approval window, or should the slot remain bookable? The pitfalls research notes this as a trade-off (soft-hold risks permanent lockout if the operator never reviews; open slots risk double-submission). Decide this during Phase 1 data-model design based on the operator's expected response time.
- **PDF generation library:** Not evaluated in detail. Low risk — defer to Phase 6 planning.

---

## Sources

### Primary (HIGH confidence)
- Official Prisma docs (prisma.io) — SQLite quickstart, Next.js integration, singleton pattern
- Official Next.js releases (github.com/vercel/next.js) — version 16.1.6 verified
- Official better-auth releases and docs (better-auth.com) — version 1.4.18, Next.js integration
- Official Resend SDK releases (github.com/resend) — version 6.9.1
- Official React Email releases (github.com/resend/react-email) — version 5.2.5
- Official Tailwind CSS releases (github.com/tailwindlabs) — version 4.1.18
- Official Zod releases (github.com/colinhacks/zod) — version 4.3.6
- OWASP Authentication Cheat Sheet — rate-limiting and brute-force prevention guidance
- Lucia v3 deprecation notice (github.com/lucia-auth/lucia/issues/1787) — confirmed deprecated March 2025

### Secondary (MEDIUM confidence)
- People Managing People, YaRooms, Officely, FMX, MRI Software — competitor feature analyses for meeting room booking (10+ sources cross-referenced)
- Medium system-design articles — booking lifecycle state machines, observer pattern for notifications, concurrency control (multiple convergent sources; direct fetch blocked on several)
- HackerNoon, ITNext — race condition patterns in booking systems
- Skedda, OfficeRnD platform pages — competitor feature comparison baseline
- ACM digital library — approval workflow state-machine patterns (academic source)

### Tertiary (LOW confidence)
- None. All findings are supported by at least two independent sources.

---
*Research completed: 2026-02-04*
*Ready for roadmap: yes*
