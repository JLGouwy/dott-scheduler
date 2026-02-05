# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-03)

**Core value:** Anyone can book the meeting room online and the team can manage approvals.
**Current focus:** Phase 2 - Calendar and Booking

## Current Position

Phase: 2 of 5 (Calendar and Booking)
Plan: 1 of 3 in current phase
Status: In progress
Last activity: 2026-02-05 -- Completed 02-01-PLAN.md (calendar and pricing utilities)

Progress: [███░░░░░░░] ~30% (3 plans complete)

## Performance Metrics

**Velocity:**
- Total plans completed: 3
- Average duration: 3 min
- Total execution time: 9 min

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 2 | 7 min | 3.5 min |
| 02-calendar-and-booking | 1 | 2 min | 2 min |

**Recent Trend:**
- Last 5 plans: 01-01 (4 min), 01-02 (3 min), 02-01 (2 min)
- Trend: improving

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Phase 1: Soft-hold vs. open-slot policy for PENDING bookings needs to be decided during data-model design. Research flags this as a trade-off (soft-hold risks permanent lockout if operator never reviews; open slots risk double-submission). Decide based on expected operator response time.
- Phase 1: UTC-first schema with Brussels-timezone display is locked in. All times stored UTC, converted to CET/CEST at render time.
- Phase 5: Cancellation token design (JWT vs. HMAC, expiry window, single-use enforcement) is a security decision that deserves focused design work before implementation. Research flags this as the one spike worth running.
- 01-01: Prisma 7 flat layout adopted (lib/generated/prisma). Import path is ./generated/prisma/client (Prisma 7 uses client.ts entry, not index). Datasource URL lives in prisma.config.ts only.
- 01-01: Next.js 16.1.6 scaffold uses flat layout (app/, lib/ at root). @/* alias maps to project root.
- 01-02: date-fns added as explicit dependency. @date-fns/tz does not pull it transitively; format/startOfDay require it directly.
- 01-02: datasource block kept without url field per 01-01 pattern. prisma.config.ts owns DATABASE_URL.
- 01-02: prisma/dev.db added to .gitignore.
- 01-02: Intl.DateTimeFormat with en-GB locale for CET/CEST labels (en-US produces GMT+N).
- 02-01: react-big-calendar with date-fns localizer for calendar UI.
- 02-01: EUR 10/hour flat rate pricing. VAT deferred to Phase 4.
- 02-01: Event colors: amber for PENDING, green for APPROVED, blue for selection.

### Pending Todos

None yet.

### Blockers/Concerns

- Research gap: Operator has not been interviewed to confirm (a) whether manual approval is required or auto-confirm would work, (b) whether end-of-month invoicing is the only billing model. Flagged in research SUMMARY.md. Does not block Phase 1 or 2; revisit before Phase 4.
- Observation: lib/schemas/booking.ts has Zod 4 API error (untracked file). Needs fixing when that plan is executed.

## Session Continuity

Last session: 2026-02-05T14:12:35Z
Stopped at: Completed 02-01-PLAN.md
Resume file: None
