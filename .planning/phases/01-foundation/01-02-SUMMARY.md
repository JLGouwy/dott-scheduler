---
phase: 01-foundation
plan: 02
subsystem: database
tags: [prisma, sqlite, date-fns, timezone, booking]

# Dependency graph
requires:
  - phase: 01-foundation plan 01
    provides: Next.js scaffold, Prisma 7 client config, flat layout (lib/ at root)
provides:
  - Booking model with BookingStatus enum and @@unique([date, startTime]) constraint
  - Initial migration creating Booking table in SQLite
  - Timezone utilities (lib/tz.ts) for UTC storage / Brussels display
  - date-fns dependency added for format/startOfDay
affects: [02-booking-form, 03-approval-flow, 04-invoicing, all phases using Booking model or timezone display]

# Tech tracking
tech-stack:
  added: [date-fns]
  patterns:
    - "UTC-first storage: all DateTime fields store UTC; Brussels conversion at render time only"
    - "Brussels day derivation: date column populated via startOfDay on TZDate, not raw UTC midnight"
    - "Single-source timezone: SPACE_TZ constant in lib/tz.ts, never hardcoded CET/CEST"

key-files:
  created:
    - lib/tz.ts
    - prisma/migrations/20260204190202_init/migration.sql
    - prisma/migrations/migration_lock.toml
  modified:
    - prisma/schema.prisma
    - .gitignore
    - package.json
    - package-lock.json

key-decisions:
  - "date-fns added as explicit dependency: @date-fns/tz requires date-fns for format/startOfDay but does not pull it as a transitive dep"
  - "datasource block kept without url field: per 01-01 decision, DATABASE_URL lives in prisma.config.ts only"
  - "prisma/dev.db added to .gitignore: local SQLite database file should not be version-controlled"

patterns-established:
  - "Timezone pattern: import TZDate from @date-fns/tz, use SPACE_TZ from lib/tz.ts, pass TZDate to date-fns format"
  - "Date column pattern: derive Brussels calendar day via brusselsDayFromUTC(startTime) before insert"

# Metrics
duration: 3min
completed: 2026-02-04
---

# Phase 1 Plan 2: Booking Data Model and Timezone Utilities Summary

**Prisma Booking model with 4-status enum and composite unique slot constraint, plus UTC/Brussels timezone conversion utilities using @date-fns/tz**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-04T19:01:47Z
- **Completed:** 2026-02-04T19:04:52Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments
- Booking model defined with BookingStatus enum (PENDING, APPROVED, DECLINED, CANCELLED), slot fields, company/contact fields, and audit timestamps
- @@unique([date, startTime]) composite constraint enforced at database level to prevent double-booking race conditions
- Initial migration created and applied; SQLite dev.db generated with Booking table and unique index
- lib/tz.ts provides the full Brussels/UTC conversion layer: toBrussels, brusselsDayFromUTC, brusselsToUTC, formatSlot, formatForDisplay
- Application builds and starts cleanly; TypeScript compilation passes with no errors

## Task Commits

Each task was committed atomically:

1. **Task 1: Define Booking schema with status enum and unique constraint** - `4d4bbb6` (feat)
2. **Task 2: Create timezone utilities for UTC/Brussels conversion** - `1e97cec` (feat)
3. **Task 3: Verify complete Phase 1 integration** - verification only, no commit needed

## Files Created/Modified
- `prisma/schema.prisma` - BookingStatus enum and Booking model with all required fields and constraints
- `prisma/migrations/20260204190202_init/migration.sql` - DDL: CREATE TABLE Booking with UNIQUE index on (date, startTime)
- `prisma/migrations/migration_lock.toml` - Migration lock file (SQLite provider)
- `lib/tz.ts` - Timezone utilities: SPACE_TZ, toBrussels, brusselsDayFromUTC, brusselsToUTC, formatSlot, formatForDisplay
- `.gitignore` - Added /prisma/dev.db to prevent committing local database
- `package.json` / `package-lock.json` - Added date-fns dependency

## Decisions Made
- **date-fns added explicitly:** @date-fns/tz does not pull date-fns as a transitive dependency; format and startOfDay imports require it directly.
- **datasource block left without url:** Per 01-01 decision, the DATABASE_URL is configured in prisma.config.ts only. Adding url = env("DATABASE_URL") to the schema would be redundant and violate the established pattern.
- **prisma/dev.db gitignored:** Local SQLite database file; committing it would bloat the repo and cause merge conflicts.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing date-fns dependency**
- **Found during:** Task 2 (timezone utilities)
- **Issue:** lib/tz.ts imports `format` and `startOfDay` from `date-fns`, but `date-fns` was not in package.json or node_modules. Only `@date-fns/tz` was installed.
- **Fix:** Ran `npm install date-fns` to add it as a direct dependency.
- **Files modified:** package.json, package-lock.json
- **Verification:** TypeScript compilation passes, all format calls resolve correctly.
- **Committed in:** 1e97cec (Task 2 commit)

**2. [Rule 2 - Missing Critical] Added prisma/dev.db to .gitignore**
- **Found during:** Task 1 (after migration created the database file)
- **Issue:** prisma/dev.db is a local SQLite database created by `prisma migrate dev`. It was untracked and would have been staged with migration files. Committing it would bloat the repository and cause merge conflicts when multiple developers run migrations.
- **Fix:** Added `/prisma/dev.db` to .gitignore.
- **Files modified:** .gitignore
- **Verification:** `git status` no longer shows prisma/dev.db as untracked.
- **Committed in:** 4d4bbb6 (Task 1 commit)

**3. [Rule 1 - Bug] Prisma client not regenerated after migration**
- **Found during:** Task 1 verification
- **Issue:** `prisma migrate dev` ran successfully and created the migration, but the generated client files still showed "no enums in the schema" -- the Booking model and BookingStatus enum were absent from lib/generated/prisma/.
- **Fix:** Ran `npx prisma generate` explicitly to force regeneration.
- **Files modified:** lib/generated/prisma/ (gitignored, not committed)
- **Verification:** enums.ts exports BookingStatus, models.ts re-exports Booking type.
- **Committed in:** N/A (generated files are gitignored)

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 missing critical, 1 bug)
**Impact on plan:** All fixes necessary for correctness. No scope creep.

## Issues Encountered
- Prisma 7 `migrate dev` did not auto-regenerate the client in this environment. Explicit `prisma generate` was required. This is a known behavior difference in Prisma 7 with external config files.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Booking data model is locked and migrated. All subsequent phases can import and query the Booking model via the prisma client in lib/prisma.ts.
- Timezone utilities are ready for use in any component or API route via `import { toBrussels, formatSlot, ... } from "@/lib/tz"`.
- Phase 1 foundation is complete: scaffold, Prisma config, Booking schema, and timezone layer are all in place.

---
*Phase: 01-foundation*
*Completed: 2026-02-04*
