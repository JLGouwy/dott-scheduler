# Phase 1: Foundation - Research

**Researched:** 2026-02-04
**Domain:** Project scaffolding, Prisma 7 schema design with SQLite, UTC-first timezone strategy with Brussels display
**Confidence:** HIGH (Prisma 7 docs verified via official upgrade guide and release notes; @date-fns/tz verified via official date-fns blog and GitHub; singleton pattern confirmed across multiple current sources)

---

## Summary

Phase 1 is the data-model and scaffolding phase. Nothing else in the project can be built without it. There are exactly three things to get right here, in order of consequence: (1) the Prisma schema -- the status enum, the unique constraint that prevents double-booking, and the UTC timestamp columns; (2) the timezone strategy -- `@date-fns/tz` with `TZDate` is the first-class solution for date-fns v4, and it integrates directly with react-big-calendar's date-fns localizer; (3) the soft-hold vs. open-slot decision for PENDING bookings, which is a schema-level choice that determines whether a pending booking blocks the slot or not. Everything else in this phase (scaffolding, singleton pattern, migrations) is standard wiring with well-documented steps.

Prisma 7 introduces mandatory driver adapters and a new `prisma.config.ts` file. The mapped-enum bug that affected Prisma 7.0 is fixed in 7.3.0 (the version this project targets). Enums on SQLite are enforced at the ORM level, not the database level -- Prisma stores them as TEXT. The `globalThis` singleton pattern is still required for Next.js hot-reload compatibility.

**Primary recommendation:** Scaffold with `create-next-app`, wire Prisma 7 with the `@prisma/adapter-better-sqlite3` singleton, define the Booking schema with `@@unique([date, startTime])` and a `BookingStatus` enum, and install `@date-fns/tz` for all timezone work. Do not use `date-fns-tz` (the third-party v2/v3 package) -- it is superseded by `@date-fns/tz` in the date-fns v4 ecosystem.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6 | Full-stack framework; App Router, Server Components, API routes | Already locked in by project research. Single repo for public site and backoffice. |
| Prisma | 7.3.0 | ORM + migrations | Declarative schema, type-safe client, `prisma migrate` for reproducible migrations on the file-based SQLite DB. |
| @prisma/client | 7.3.0 | Generated type-safe query client | Ships with Prisma. Output path is now mandatory; configure in generator block. |
| @prisma/adapter-better-sqlite3 | (latest, peered to Prisma 7) | Driver adapter connecting Prisma Client to SQLite | Mandatory in Prisma 7. Replaces the old engine-based connection. Prisma 7.3.0 pins the underlying better-sqlite3 version to work around a SQLite 3.51.0 bug. |
| @date-fns/tz | (latest, peers with date-fns 4.x) | Timezone-aware date handling for Brussels CET/CEST | First-class timezone package for date-fns v4. Provides `TZDate` which integrates transparently with all date-fns functions and, critically, with react-big-calendar's DateFnsLocalizer. |
| date-fns | 4.x | Date arithmetic, formatting | Already a peer dependency of react-big-calendar. `@date-fns/tz` is its official timezone companion. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| TypeScript | 5.9.x | Type safety | Required by Prisma 7 (minimum 5.4.0). Already locked in. |
| Tailwind CSS | 4.1.18 | Styling | Already locked in. No config file in v4. |
| shadcn/ui | CLI-installed | Component primitives | Already locked in. Used later phases; install now during scaffold so the CLI scaffolding runs cleanly. |
| dotenv | latest | Environment variable loading | Required by `prisma.config.ts` to load DATABASE_URL. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @date-fns/tz | date-fns-tz (third-party, v2/v3) | date-fns-tz is superseded. date-fns v4 ships `@date-fns/tz` as its official timezone package. Using the old package against date-fns 4.x invites API mismatches. |
| @date-fns/tz | luxon | Luxon is excellent but would be a second date library alongside date-fns, which react-big-calendar already requires. Single date library is the right call. |
| @@unique([date, startTime]) | Application-layer check only | A DB-level unique constraint is the only reliable guard against the double-booking race condition. Application checks are racy. |
| Soft-hold (PENDING blocks slot) | Open-slot (PENDING does not block) | See the Open Questions section. This is the one decision this phase must make. |

**Installation:**
```bash
# Scaffold (if not already done)
npx create-next-app@latest dott-scheduler --ts --tailwind --eslint --app
cd dott-scheduler

# shadcn/ui
npx shadcn@latest init

# Prisma 7 + SQLite
npm install @prisma/client @prisma/adapter-better-sqlite3
npm install -D prisma @types/better-sqlite3

# Timezone
npm install @date-fns/tz

# dotenv for prisma.config.ts
npm install dotenv
```

---

## Architecture Patterns

### Recommended Project Structure (Phase 1 scope only)

```
prisma/
├── schema.prisma          # Booking model, BookingStatus enum, datasource
├── migrations/            # Created by `prisma migrate dev`
└── seed.ts                # (optional) Seed script for dev data

src/
├── lib/
│   ├── prisma.ts          # PrismaClient singleton (globalThis pattern)
│   └── tz.ts              # Timezone constants and helper functions
└── app/
    └── layout.tsx         # (scaffolded by create-next-app)

prisma.config.ts           # Prisma 7 config (schema path, datasource URL)
.env                       # DATABASE_URL=file:./prisma/dev.db
```

### Pattern 1: Prisma 7 PrismaClient Singleton with Driver Adapter

**What:** In Prisma 7, the driver adapter must be explicitly instantiated and passed to PrismaClient. The `globalThis` singleton pattern prevents connection-pool exhaustion during Next.js hot reloads in development.

**When to use:** Always. This is not optional in Next.js + Prisma 7.

**Example:**
```typescript
// src/lib/prisma.ts
// Source: Prisma 7 upgrade guide + community-verified pattern (2025-2026)

import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../../generated/prisma";
// NOTE: adjust import path to match your generator output setting

const connectionString =
  process.env.DATABASE_URL ?? "file:./prisma/dev.db";

const adapter = new PrismaBetterSqlite3({ url: connectionString });

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

**Key points:**
- `new PrismaClient({ datasourceUrl: ... })` is removed in Prisma 7. The adapter is the only way to wire the database.
- The adapter receives the connection URL directly; the schema's `datasource db` block is still present but the URL is provided at runtime.
- In production, a fresh instance is created per process. In development, the instance persists across hot reloads via `globalThis`.

### Pattern 2: Prisma 7 Configuration File

**What:** Prisma 7 introduces `prisma.config.ts` at the project root. It replaces scattered config across `.env` and CLI flags.

**When to use:** Always in Prisma 7.

**Example:**
```typescript
// prisma.config.ts
// Source: Prisma 7 upgrade guide

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL || "file:./prisma/dev.db",
  },
});
```

### Pattern 3: UTC-First Schema with Brussels-Timezone Display

**What:** All `DateTime` columns store UTC. All user-facing display converts to `Europe/Brussels` using `@date-fns/tz`. The timezone identifier `"Europe/Brussels"` is defined once in a config constant -- never hardcoded as `"CET"` or `"CEST"` (those are labels, not IANA identifiers; using them does not handle DST transitions).

**When to use:** Every time a timestamp enters or leaves the database.

**Example:**
```typescript
// src/lib/tz.ts
// Source: @date-fns/tz official docs + date-fns v4 blog

import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

// Single source of truth for the coworking space's timezone.
// Always use the IANA identifier, never "CET" or "CEST".
export const SPACE_TZ = "Europe/Brussels";

/**
 * Convert a UTC Date (e.g. from Prisma) to a TZDate in Brussels.
 * Pass this to any date-fns function or to react-big-calendar events.
 */
export function toBrussels(utcDate: Date): TZDate {
  return new TZDate(utcDate, SPACE_TZ);
}

/**
 * Format a date for display with an explicit timezone label.
 * Example output: "15 juli 2026, 10:00–11:30 CEST"
 *
 * The `zzz` token produces the short label (CET or CEST) automatically
 * based on the date -- no manual DST logic needed.
 */
export function formatForDisplay(utcDate: Date, pattern: string): string {
  const zoned = toBrussels(utcDate);
  return format(zoned, pattern);
  // e.g. formatForDisplay(someUtcDate, "d MMMM yyyy, HH:mm zzz")
  //   => "15 juli 2026, 10:00 CEST"
}

/**
 * Convert a Brussels local time (e.g. from a booking form) to UTC
 * for storage. The TZDate constructor handles this: creating a TZDate
 * with Brussels components and then reading .toISOString() gives UTC.
 */
export function brusselsToUTC(
  year: number,
  month: number, // 0-indexed
  day: number,
  hours: number,
  minutes: number
): Date {
  const tzDate = new TZDate(year, month, day, hours, minutes, 0, SPACE_TZ);
  return new Date(tzDate.toISOString());
}
```

**Integration with react-big-calendar:** The DateFnsLocalizer uses date-fns functions internally. Because `TZDate` instances are accepted anywhere a `Date` is expected, wrapping event start/end times with `toBrussels()` before passing them to the calendar is sufficient. The calendar will render in Brussels time without any additional configuration.

### Pattern 4: Booking Schema with Status Enum and Slot Unique Constraint

**What:** The Prisma schema defines a `BookingStatus` enum and a `Booking` model with a composite unique constraint on `(date, startTime)`. Enums on SQLite are enforced at the ORM level (stored as TEXT in the database). The mapped-enum regression in Prisma 7.0 is fixed in 7.3.0 -- do not use `@map` on enum values unless you have a specific reason.

**When to use:** This is the Booking model definition for Phase 1.

**Example:**
```prisma
// prisma/schema.prisma

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

enum BookingStatus {
  PENDING
  APPROVED
  DECLINED
  CANCELLED
}

model Booking {
  id          Int           @id @default(autoincrement())
  status      BookingStatus @default(PENDING)

  // Slot definition -- all times stored in UTC.
  // `date` is the calendar date in UTC (use with caution at date boundaries;
  // see Common Pitfalls).
  // `startTime` and `endTime` are full UTC timestamps.
  date        DateTime
  startTime   DateTime
  endTime     DateTime

  // Unique constraint: one booking per (date, startTime).
  // This is the database-level guard against double-booking.
  // Prisma will reject a second insert for the same slot at the DB level,
  // not just the application level.
  @@unique([date, startTime])

  // Company and contact details (collected for invoicing).
  companyName  String
  vatNumber    String
  firstName    String
  lastName     String
  email        String
  phone        String

  // Audit timestamps -- Prisma sets these automatically.
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

**Notes on the unique constraint:**
- `@@unique([date, startTime])` creates a composite unique index on the two columns.
- Do NOT use `@@index([date, startTime], { type: "Unique" })` -- that is invalid syntax. Use `@@unique`.
- SQLite serialises all writes, so the race-condition window is extremely small. The unique constraint is the safety net that catches anything that slips through.
- The `date` column is redundant with `startTime` (you can derive the date from the timestamp), but it is included because: (a) it makes availability queries significantly simpler (filter by date without extracting date parts), and (b) it is the first element of the unique constraint, which means date-range index scans are efficient.

### Anti-Patterns to Avoid

- **Using `"CET"` or `"CEST"` as a timezone identifier:** These are abbreviations, not IANA identifiers. `new TZDate(date, "CET")` will not work correctly (or at all) across DST transitions. Always use `"Europe/Brussels"`.
- **Storing times as strings like `"10:00"`:** Loses date context, timezone context, and makes all comparisons and conflict checks fragile. Store full `DateTime` values in UTC.
- **Using `date-fns-tz` (the third-party package) with date-fns v4:** The official package is `@date-fns/tz`. Mixing the two invites subtle API incompatibilities.
- **Using `@@index` with `unique: true` instead of `@@unique`:** Prisma will throw `P1012 error: No such argument`. The correct syntax is `@@unique([...])`.
- **Skipping `prisma.config.ts`:** In Prisma 7, this file is how the CLI finds the schema and datasource. Without it, `prisma migrate` and `prisma generate` will not work as expected.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Timezone conversion (UTC <-> Brussels) | Manual offset arithmetic (`date.getTime() + offset`) | `@date-fns/tz` TZDate | DST transitions (March/October) make manual offset arithmetic wrong twice a year. TZDate handles this via the Intl API. |
| Timezone label display (CET vs CEST) | Conditional string logic (`if summer then "CEST"`) | `format(date, "... zzz")` with TZDate | The `zzz` token produces the correct label automatically based on the date. No manual DST boundary logic needed. |
| Double-booking prevention | Application-layer check-then-insert | `@@unique([date, startTime])` in Prisma schema | Race conditions between check and insert are the #1 cause of double-bookings. DB constraints are the only reliable guard. |
| Enum validation on input | Manual string comparison before insert | Prisma's generated enum type | Prisma Client's TypeScript types reject invalid enum values at compile time. At runtime, the ORM-level enforcement catches anything that bypasses types. |
| PrismaClient lifecycle management | Manual connection open/close | Singleton pattern with globalThis | Next.js hot reloads create new module instances. Without the singleton, each reload opens a new connection pool. The globalThis pattern is the documented solution. |

**Key insight:** In a foundation phase, the temptation is to "keep it simple" by hand-rolling small utilities. The problems above look simple on the surface but have well-known failure modes (DST bugs, race conditions, connection exhaustion). Use the established tools.

---

## Common Pitfalls

### Pitfall 1: Date Boundary Shift in the Unique Constraint

**What goes wrong:** A booking at 23:30 Brussels time on a Tuesday is stored as 21:30 UTC on the same day (CET, winter) or 21:30 UTC (CEST, summer). But a booking at 00:30 Brussels time on Wednesday is stored as 22:30 UTC on Tuesday (CET) or 22:30 UTC on Tuesday (CEST). If the `date` column in the unique constraint is derived from the UTC timestamp's date, these two bookings -- which are on different Brussels days -- could collide on the same UTC date.

**Why it happens:** The `date` column is meant to represent the calendar day as seen by the coworking space (Brussels), but if it's set from the UTC timestamp's date, it shifts across midnight.

**How to avoid:** When populating the `date` column, derive it from the Brussels local date, not the UTC date. Use `toBrussels()` to convert the start time to Brussels, extract the date components, then store. Alternatively, store `date` as the truncated Brussels date (midnight Brussels time in UTC).

**Warning signs:** Bookings at 23:00-00:30 Brussels time showing up on the wrong day in the calendar, or unique constraint violations for slots that appear to be on different days.

### Pitfall 2: Prisma 7 Generator Output Path Mismatch

**What goes wrong:** The `import { PrismaClient } from "@prisma/client"` import path no longer works by default in Prisma 7. The generator `output` field is now mandatory, and the generated client lives at that path.

**Why it happens:** Prisma 7 made the output path explicit. The default `node_modules/.prisma/client` path is gone unless you explicitly set it.

**How to avoid:** Set `output` in the generator block (e.g., `output = "../generated/prisma"`). Update all imports to match. The DEV community tutorial for Next.js 16 + Prisma 7 uses `output = "../generated/prisma"` -- follow that pattern.

**Warning signs:** `Cannot find module '@prisma/client'` after running `prisma generate`. The generated files are at a different path than expected.

### Pitfall 3: Forgetting the `nextCookies` Plugin (Relevant Later, but Install Now)

**What goes wrong:** This is a better-auth pitfall that surfaces in Phase 4, but it is worth noting here because better-auth is installed during scaffolding. Without the `nextCookies` plugin, cookies set in Server Actions are silently dropped.

**Why it happens:** Next.js Server Actions do not automatically forward Set-Cookie headers. better-auth's `nextCookies` plugin patches this.

**How to avoid:** When configuring better-auth (Phase 4), include `nextCookies()` in the plugins array from the start. Do not add it as an afterthought when login stops working.

**Warning signs:** Login appears to succeed but the session cookie is never set. Subsequent requests are unauthenticated.

### Pitfall 4: Using `prisma db push` Instead of `prisma migrate dev`

**What goes wrong:** `prisma db push` syncs the schema to the database without creating migration files. For a file-based SQLite database, this means schema changes are invisible in version control. If the database file is deleted or the project is cloned fresh, the schema is gone.

**Why it happens:** `db push` is faster for rapid prototyping. Developers use it out of habit and never switch to migrations.

**How to avoid:** Use `prisma migrate dev --name <description>` for every schema change, from the very first one. Migration files live in `prisma/migrations/` and are committed to git. This is the documented pattern for production use.

**Warning signs:** No `prisma/migrations/` directory exists after schema changes have been made.

---

## Code Examples

Verified patterns from official sources:

### Prisma 7 Schema Initialization

```bash
# Initialize Prisma with SQLite
npx prisma init --datasource-provider sqlite

# This creates:
#   prisma/schema.prisma  (with sqlite datasource)
#   .env                  (with DATABASE_URL=file:./dev.db)

# After editing schema.prisma, create and apply the first migration:
npx prisma migrate dev --name init
# This creates prisma/migrations/YYYYMMDD.../migration.sql
# and generates the Prisma Client
```

### Full Booking Schema (Phase 1 target)

```prisma
// prisma/schema.prisma

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

enum BookingStatus {
  PENDING
  APPROVED
  DECLINED
  CANCELLED
}

model Booking {
  id         Int           @id @default(autoincrement())
  status     BookingStatus @default(PENDING)

  // Slot: all stored as UTC. `date` is the Brussels calendar day
  // (derived from startTime converted to Brussels, then truncated to
  // midnight UTC -- see tz.ts helpers). This is the first element of
  // the unique constraint so date-range queries are index-efficient.
  date       DateTime
  startTime  DateTime
  endTime    DateTime

  // Prevents two bookings for the same slot.
  @@unique([date, startTime])

  // Booker details (for invoicing)
  companyName String
  vatNumber   String
  firstName   String
  lastName    String
  email       String
  phone       String

  // Audit
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}
```

### Timezone Utilities (Phase 1 target)

```typescript
// src/lib/tz.ts

import { TZDate } from "@date-fns/tz";
import { format, startOfDay } from "date-fns";

/** IANA identifier for the coworking space. Never use "CET"/"CEST". */
export const SPACE_TZ = "Europe/Brussels";

/** Wrap a UTC Date in a Brussels TZDate for display or date-fns operations. */
export function toBrussels(utcDate: Date): TZDate {
  return new TZDate(utcDate, SPACE_TZ);
}

/**
 * Derive the Brussels calendar date from a UTC startTime.
 * Used to populate the `date` column in the Booking model.
 * Returns a Date representing midnight Brussels time (in UTC).
 */
export function brusselsDayFromUTC(utcStartTime: Date): Date {
  const inBrussels = new TZDate(utcStartTime, SPACE_TZ);
  // startOfDay in Brussels context gives midnight Brussels
  const midnightBrussels = startOfDay(inBrussels);
  // Convert back to a plain Date (UTC)
  return new Date(midnightBrussels.toISOString());
}

/**
 * Format a UTC date for user-facing display with timezone label.
 *
 * Examples:
 *   formatSlot(startUtc, endUtc)
 *     => "15 juli 2026, 10:00–11:30 CEST"
 *
 * The `zzz` token outputs CET or CEST automatically.
 */
export function formatSlot(startUtc: Date, endUtc: Date): string {
  const start = toBrussels(startUtc);
  const end = toBrussels(endUtc);
  const dateStr = format(start, "d MMMM yyyy");
  const startTime = format(start, "HH:mm");
  const endTime = format(end, "HH:mm");
  const tzLabel = format(start, "zzz"); // "CET" or "CEST"
  return `${dateStr}, ${startTime}–${endTime} ${tzLabel}`;
}
```

### Prisma Client Singleton (Phase 1 target)

```typescript
// src/lib/prisma.ts

import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../../generated/prisma";

const connectionString =
  process.env.DATABASE_URL ?? "file:./prisma/dev.db";

const adapter = new PrismaBetterSqlite3({ url: connectionString });

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `prisma-client-js` generator | `prisma-client` generator with mandatory `output` | Prisma 7.0 | Import paths change. Must update all PrismaClient imports to the new output path. |
| Engine-based DB connection | Driver adapter (`@prisma/adapter-better-sqlite3`) | Prisma 7.0 | No more Rust binaries. Adapter must be explicitly instantiated and passed to PrismaClient. |
| `new PrismaClient({ datasourceUrl })` | `new PrismaClient({ adapter })` | Prisma 7.0 | `datasourceUrl` option is removed. URL goes to the adapter constructor. |
| `.env`-only config | `prisma.config.ts` + `.env` | Prisma 7.0 | Schema path and datasource URL are now configured in `prisma.config.ts`. |
| `date-fns-tz` (third-party) | `@date-fns/tz` (official) | date-fns 4.0 | TZDate replaces `toZonedTime`/`fromZonedTime`. First-class, smaller bundle (916 B for TZDateMini). |
| Mapped enum regression | Fixed (reverted to v6 behavior) | Prisma 7.3.0 | Do not use `@map` on enum values unless required. The generated TypeScript enum values use schema names. |

**Deprecated/outdated:**
- `prisma-client-js` generator: Replaced by `prisma-client`. Will be removed in a future version.
- `date-fns-tz` (the `marnusw/date-fns-tz` package): Superseded by `@date-fns/tz` for date-fns v4+. Do not install.
- `new PrismaClient({ datasourceUrl: ... })`: Removed in Prisma 7. Use the adapter pattern.

---

## Open Questions

1. **Soft-hold vs. open-slot for PENDING bookings**
   - What we know: STATE.md flags this as a Phase 1 decision. PITFALLS.md documents the trade-off: soft-hold (PENDING blocks the slot) risks permanent lockout if the operator never reviews; open-slot (PENDING does not block) risks double-submission for the same time.
   - What's unclear: The operator's expected response time. If the operator reviews within hours, soft-hold is safe. If reviews can take days, slots get locked indefinitely.
   - Recommendation: **Go with soft-hold paired with a 24-hour auto-release timeout.** Rationale: (a) the project requires physical key handover, which means the operator is actively involved -- response times should be hours, not days; (b) the 24h cancellation policy (CANCEL-04) already establishes a 24h horizon in the product; (c) open-slot requires conflict-resolution logic when two bookings are approved for the same slot, which is a harder problem; (d) soft-hold + auto-release is the pattern documented in PITFALLS.md as "acceptable only if paired with an auto-release timeout." The auto-release can be implemented as a simple check on booking creation: if a PENDING booking exists for a slot and is older than 24 hours, treat it as cancelled and allow the new booking. This avoids a background job.
   - Schema impact: No schema change either way. The `@@unique([date, startTime])` constraint enforces one booking per slot regardless. The difference is in the application logic that decides whether to count PENDING bookings as "occupying" a slot for availability queries.

2. **`date` column derivation: Brussels day or UTC day?**
   - What we know: The `date` column is the first element of `@@unique([date, startTime])`. If it represents the UTC calendar day, bookings near midnight Brussels time can collide on the wrong day (see Pitfall 1). If it represents the Brussels calendar day, the value must be computed from the Brussels-converted startTime.
   - What's unclear: Nothing -- this is resolved by the research. The answer is Brussels day.
   - Recommendation: **Derive `date` from the Brussels calendar day.** Use `brusselsDayFromUTC()` from `src/lib/tz.ts` when inserting or updating a Booking. This keeps the unique constraint semantically correct (one booking per Brussels-visible time slot) and keeps availability queries simple (filter by Brussels date).

---

## Sources

### Primary (HIGH confidence)
- Prisma 7.3.0 release notes -- [github.com/prisma/prisma/releases/tag/7.3.0](https://github.com/prisma/prisma/releases/tag/7.3.0) -- mapped enum fix confirmed, SQLite pin confirmed
- Prisma 7 upgrade guide -- [prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7) -- driver adapter requirement, prisma.config.ts, Node.js 20.19+ minimum
- Prisma models reference -- [prisma.io/docs/orm/prisma-schema/data-model/models](https://www.prisma.io/docs/orm/prisma-schema/data-model/models) -- enum definition, @@unique syntax, @default(now()), @updatedAt
- Prisma unique constraints + indexes (SQLite) -- [prisma.io/docs/guides/general-guides/database-workflows/unique-constraints-and-indexes/sqlite](https://www.prisma.io/docs/guides/general-guides/database-workflows/unique-constraints-and-indexes/sqlite) -- composite unique on SQLite confirmed
- date-fns v4.0 blog post -- [blog.date-fns.org/v40-with-time-zone-support/](https://blog.date-fns.org/v40-with-time-zone-support/) -- TZDate announced as first-class timezone solution
- @date-fns/tz GitHub -- [github.com/date-fns/tz](https://github.com/date-fns/tz) -- TZDate API, TZDateMini, tz() context function
- @date-fns/tz npm -- [npmjs.com/package/@date-fns/tz](https://www.npmjs.com/package/@date-fns/tz) -- installation, peer dependency on date-fns

### Secondary (MEDIUM confidence)
- Next.js 16 + Prisma 7 tutorial -- [dev.to/myogeshchavan97](https://dev.to/myogeshchavan97/how-to-build-a-task-management-app-using-nextjs-16-and-prisma-7-4mcf) -- full setup walkthrough, adapter instantiation pattern verified
- Robin Wieruch: Next.js + Prisma + SQLite -- [robinwieruch.de/next-prisma-sqlite/](https://www.robinwieruch.de/next-prisma-sqlite/) -- singleton pattern, globalThis usage confirmed
- Prisma singleton pattern analysis -- [dev.to (_877737de)](https://dev.to/_877737de2d34ff8c6265/optimizing-connection-pools-with-prismaclient-singleton-pattern-in-nextjs-3emf) -- dev vs production behavior, globalThis cast approach
- Prisma blog: 7.3.0 release -- [prisma.io/blog/prisma-orm-7-3-0](https://www.prisma.io/blog/prisma-orm-7-3-0) -- enum regression revert, SQLite pin rationale

### Tertiary (LOW confidence)
- None. All findings in this research are supported by at least one PRIMARY source.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- Prisma 7.3.0 release notes and upgrade guide are official. @date-fns/tz is the official date-fns v4 timezone package. Singleton pattern is documented by Prisma and confirmed by multiple current guides.
- Architecture: HIGH -- Schema design and singleton pattern are directly from official docs. Timezone strategy follows the official @date-fns/tz API with no guesswork.
- Pitfalls: HIGH -- Date boundary shift is a logical consequence of the UTC storage strategy (derived, not from a blog post). Generator output path change is documented in the Prisma 7 upgrade guide.

**Research date:** 2026-02-04
**Valid until:** 2026-03-04 (Prisma and date-fns are stable; 30-day window is appropriate. Re-check if either library releases a major version.)
