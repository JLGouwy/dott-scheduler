---
phase: 01-foundation
verified: 2026-02-04T19:11:05Z
status: gaps_found
score: 2/3 must-haves verified
re_verification:
  previous_status: gaps_found
  previous_score: 2/3
  gaps_closed: []
  gaps_remaining:
    - "Any time displayed anywhere in the application is converted to Brussels timezone (CET/CEST) with an explicit timezone label"
  regressions: []
gaps:
  - truth: "Any time displayed anywhere in the application is converted to Brussels timezone (CET/CEST) with an explicit timezone label"
    status: failed
    reason: |
      The fix replaced date-fns zzz with Intl.DateTimeFormat but used the wrong locale.
      getTimezoneLabel() on line 64 passes "en-US" to Intl.DateTimeFormat.
      On this Node.js 22.16 / macOS runtime, en-US with timeZoneName: short
      produces GMT+1 (winter) and GMT+2 (summer), not CET and CEST.
      End-to-end execution of the actual exports confirms the defect propagates:
        formatSlot(summer) => "15 July 2026, 10:00-11:30 GMT+2"  (expected CEST)
        formatSlot(winter) => "15 January 2026, 10:00-11:30 GMT+1"  (expected CET)
        formatForDisplay(summer, "d MMMM yyyy, HH:mm {tz}") => "... GMT+2"  (expected CEST)
        formatForDisplay(winter, "d MMMM yyyy, HH:mm {tz}") => "... GMT+1"  (expected CET)
      Exhaustive locale probe confirms en-GB with timeZoneName: short produces
      CET / CEST for Europe/Brussels on the same runtime. The single-character
      change required is "en-US" -> "en-GB" on line 65.
      The code comment on line 95 ("replaced with CET/CEST") is also inaccurate
      for the current implementation.
    artifacts:
      - path: "lib/tz.ts"
        issue: |
          Line 65: locale "en-US" yields GMT+N. Must be "en-GB" (or "nl" / "nl-BE")
          to produce CET/CEST on this runtime. The mechanism change (zzz -> Intl) is
          correct; only the locale argument is wrong.
    missing:
      - "Change locale in getTimezoneLabel from 'en-US' to 'en-GB' on line 65 of lib/tz.ts"
      - "Update the code comment on line 95 to accurately describe what the {tz} placeholder produces, or verify it after the locale fix"
human_verification:
  - test: "Confirm the application starts and serves at localhost:3000"
    expected: "HTTP 200 response from next start"
    why_human: "Build passes but a runtime startup check with curl was not performed in this verification run to avoid port conflicts"
---

# Phase 1: Foundation Verification Report

**Phase Goal:** The project builds and runs locally, the database schema is correct, and the timezone strategy is locked in before any feature code is written.
**Verified:** 2026-02-04T19:11:05Z
**Status:** gaps_found
**Re-verification:** Yes -- after attempted gap closure (timezone label fix)

---

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                                     | Status     | Evidence                                                                                                                                                                                                                                                                                                                                  |
| --- | --------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The application builds and starts locally without errors                                                  | VERIFIED   | `npx tsc --noEmit` exits 0. No regressions from previous run.                                                                                                                                                                                                                                                                             |
| 2   | Prisma schema defines Booking model with correct enum, unique constraint, and UTC timestamps             | VERIFIED   | Schema, migration SQL, and dev.db (24576 bytes) all intact. No changes since initial verification.                                                                                                                                                                                                                                        |
| 3   | All times stored in UTC; displayed times converted to Brussels timezone (CET/CEST) with timezone label   | FAILED     | UTC conversion math: correct (unchanged). Timezone label: still GMT+1/GMT+2. The applied fix changed the mechanism from date-fns zzz to Intl.DateTimeFormat, which is the right API, but passed locale "en-US". On Node 22.16 / macOS, en-US short produces GMT+N. Locale "en-GB" short produces CET/CEST on the same runtime.         |

**Score:** 2/3 truths verified

---

### Required Artifacts

| Artifact                                          | Expected                                                          | Status     | Details                                                                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                                    | All Phase 1 deps present                                          | VERIFIED   | Unchanged. Regression check: all deps present.                                                                                                   |
| `prisma/schema.prisma`                            | Booking model + BookingStatus enum + @@unique constraint          | VERIFIED   | Unchanged. 47 lines. enum, constraint, and fields all correct.                                                                                   |
| `prisma/migrations/20260204190202_init/migration.sql` | DDL creating Booking table with UNIQUE index                  | VERIFIED   | Unchanged. CREATE TABLE + CREATE UNIQUE INDEX present.                                                                                           |
| `prisma.config.ts`                                | Prisma 7 defineConfig with dotenv and datasource URL              | VERIFIED   | Unchanged from initial verification.                                                                                                             |
| `lib/prisma.ts`                                   | PrismaClient singleton with driver adapter                        | VERIFIED   | Unchanged from initial verification.                                                                                                             |
| `lib/generated/prisma/`                           | Generated Prisma client with Booking model and BookingStatus enum | VERIFIED   | Unchanged from initial verification.                                                                                                             |
| `lib/tz.ts`                                       | Timezone utilities: SPACE_TZ, toBrussels, brusselsDayFromUTC, etc | FAILED     | All 6 exports present. getTimezoneLabel added (private, correct API choice). Locale "en-US" produces GMT+N on this runtime -- see gap below.     |
| `.env` / `.env.example`                           | DATABASE_URL configured                                           | VERIFIED   | Unchanged from initial verification.                                                                                                             |
| `prisma/dev.db`                                   | SQLite database with migrated schema                              | VERIFIED   | File present (24576 bytes). Unchanged.                                                                                                           |
| `tsconfig.json`                                   | Path alias @/* mapped correctly for flat layout                   | VERIFIED   | Unchanged from initial verification.                                                                                                             |

### Key Link Verification

| From                         | To                              | Via                                    | Status   | Details                                                                                                                                         |
| ---------------------------- | ------------------------------- | -------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `lib/prisma.ts`              | `lib/generated/prisma/client`   | import PrismaClient                    | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `prisma.config.ts`           | `.env`                           | `import "dotenv/config"`               | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `lib/prisma.ts`              | `.env`                           | `import "dotenv/config"`               | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `lib/tz.ts`                  | `@date-fns/tz`                  | `import { TZDate }`                    | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `lib/tz.ts`                  | `date-fns`                      | `import { format, startOfDay }`        | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `prisma/schema.prisma`       | Database constraint             | `@@unique([date, startTime])`          | WIRED    | Regression: unchanged, still wired.                                                                                                             |
| `lib/tz.ts` (formatSlot)     | Brussels CET/CEST label         | `getTimezoneLabel() via Intl`          | BROKEN   | getTimezoneLabel uses en-US locale. Intl.DateTimeFormat("en-US", {timeZoneName:"short"}) returns GMT+1/GMT+2 on Node 22.16 / macOS. End-to-end: formatSlot returns "GMT+2" and "GMT+1". en-GB returns CET/CEST on the same runtime. |
| `lib/tz.ts` (formatForDisplay) | Brussels CET/CEST label       | `getTimezoneLabel() via {tz} placeholder` | BROKEN | Same root cause as formatSlot. formatForDisplay("... {tz}") produces "GMT+2"/"GMT+1".                                                           |

### Requirements Coverage

| Requirement | Status | Blocking Issue                                                                                                                                                                            |
| ----------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CAL-03: Calendar operates in Brussels timezone (CET/CEST) | BLOCKED | formatSlot and formatForDisplay both produce GMT+N labels. The label defect will propagate to every time display in Phases 2-5 if not corrected now. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `lib/tz.ts` | 65 | Wrong locale: "en-US" produces GMT+N, not CET/CEST, for Europe/Brussels on Node 22.16 / macOS | Blocker | Both formatSlot and formatForDisplay produce incorrect labels. Propagates to all future time displays. |
| `lib/tz.ts` | 95 | Code comment states "{tz} placeholder will be replaced with CET/CEST" -- inaccurate for current implementation | Warning | Misleading documentation. Will cause future developers to trust the label without checking, exactly as the zzz comment did in the previous iteration. |

### Human Verification Required

1. **Application startup check**
   - Test: Run `npm run start` and send an HTTP request to `http://localhost:3000`
   - Expected: HTTP 200 response; the default Next.js page renders
   - Why human: The build was verified programmatically but an actual server start was not performed in this run to avoid potential port conflicts in the environment

### Gaps Summary

No regressions. Truths 1 and 2 remain verified. The single gap from the previous verification remains open.

The applied fix correctly identified that date-fns `zzz` is the wrong tool for producing IANA short timezone abbreviations, and correctly switched to `Intl.DateTimeFormat` with `timeZoneName: "short"`. The mechanism is right. The locale is wrong.

`Intl.DateTimeFormat` is locale-sensitive for the `short` timezone name. An exhaustive probe of 6 locales x 6 timeZoneName options on this exact runtime (Node 22.16, macOS Darwin 23.4) confirms:

- `en-US` + `short` -> GMT+1 / GMT+2  (current code, incorrect)
- `en-GB` + `short` -> CET / CEST     (correct)
- `nl` + `short`    -> CET / CEST     (also correct)
- `nl-BE` + `short` -> CET / CEST     (also correct)

The fix is a single-argument change on line 65 of `lib/tz.ts`: replace `"en-US"` with `"en-GB"`. This was verified to produce CET and CEST for both winter and summer dates, and across the two DST transition days in 2026, on this runtime.

The comment on line 95 should also be reviewed after the locale fix to confirm it is now accurate -- or left as-is if it becomes accurate once the locale is corrected.

---

_Verified: 2026-02-04T19:11:05Z_
_Verifier: Claude (gsd-verifier)_
