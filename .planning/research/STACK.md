# Stack Research

**Domain:** Meeting room booking system (coworking space, single room, no payments, no user accounts)
**Researched:** 2026-02-04
**Confidence:** HIGH (all versions verified against official GitHub releases; no claims from training data alone)

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | 16.1.6 | Full-stack framework: pages, API routes, SSR | App Router is the stable standard in 2025. Server Components reduce client bundle for calendar rendering. Built-in routing eliminates a separate router. The single framework covers both the public booking site and the password-protected backoffice — no reason to split into two repos. |
| React | 19.2 | UI runtime (ships with Next.js 16) | Included transitively. React Compiler is stable in Next.js 16, giving automatic memoization at zero cost. No manual `useMemo` needed. |
| TypeScript | 5.9.x | Type safety across the full stack | Required by Prisma 7 (minimum 5.4.0). Catches booking-logic bugs (slot overlaps, date comparisons) at compile time — exactly where they matter most in a scheduling system. |
| Tailwind CSS | 4.1.18 | Utility-first styling | No config file needed in v4 (inline theming in `globals.css`). Pairs natively with shadcn/ui. Eliminates a CSS architecture decision on a project this size. |
| shadcn/ui | latest (CLI-installed) | Accessible, unstyled component primitives | Copy-paste model means components live in your repo — no version-lock surprises. Ships a Calendar component built on react-day-picker. Provides Button, Form, Input, Dialog out of the box. Zero visual opinions to override for a coworking-space aesthetic. |

### Database & ORM

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| SQLite (via better-sqlite3) | pinned at 12.4.1 (adapter) | Persistent storage for bookings, company records | Single meeting room, low concurrency (one booking at a time for any given slot). SQLite eliminates all infrastructure: no database server, no connection strings to manage, no cloud database bill. A single file on disk. Prisma 7 has first-class SQLite support via `@prisma/adapter-better-sqlite3`. The only write-contention scenario is two simultaneous booking submissions for the same slot — handled at the application layer with a short transaction. |
| Prisma ORM | 7.3.0 | Type-safe query builder + migrations | Declarative schema maps directly to booking domain objects (Booking, Company, Slot). `prisma migrate` gives reproducible migrations — critical for a file-based DB where schema drift is invisible. Auto-generated client means zero hand-written SQL. Singleton pattern with `globalThis` required for Next.js hot-reload (documented in Prisma's Next.js guide). |

### Authentication (Backoffice Only)

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| better-auth | 1.4.18 | Password-based session auth for the `/backoffice` route subtree | Lucia v3 is deprecated (March 2025) — do not use. Auth.js (NextAuth) intentionally discourages email/password auth and forces JWT-only sessions for credentials, which is friction you don't need. better-auth ships email/password enabled with one config line, built-in rate limiting, password policies, and a `nextCookies` plugin that handles cookie-setting in Server Actions automatically. Single admin user, single password. No OAuth, no magic links — just a login form. |

### Email

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Resend (SDK) | 6.9.1 | Email delivery service | Developer-first API. 100 emails/day free tier covers this project permanently (3 emails per booking: submitted, approved/declined, confirmation). No SMTP configuration, no deliverability headaches. |
| React Email | 5.2.5 | Templating for transactional emails | Built by the same team as Resend — native integration, no HTML-string conversion step. Supports Tailwind 4. Dark mode support across email clients. Renders to static HTML at send time, so no runtime overhead. |

### Form Validation

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| React Hook Form | 7.71.1 | Uncontrolled form state management | Zero re-renders on keystroke — matters for the booking form which collects company name, contact, notes. Pairs with shadcn/ui Form components out of the box. |
| Zod | 4.3.6 | Schema validation (shared client + server) | Same schema validates the booking form on the client AND the API route on the server. Catches "company name is empty" before it hits the database. Integrates directly with React Hook Form via `zodResolver`. |

### Calendar / Scheduling UI

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| react-big-calendar | 1.19.4 | Weekly/daily calendar view showing available and booked slots | This is a scheduling app, not a date picker. react-big-calendar is Google-Calendar-style: week and day views, event blocks, time-slot granularity. react-day-picker (what shadcn uses) is a date picker — wrong shape for "show me which hours are free today." react-big-calendar supports date-fns as its localizer, keeping the date library consistent with the rest of the stack. |
| date-fns | 4.x | Date arithmetic and formatting | Peer dependency of react-big-calendar (via localizer). Also used for slot boundary calculations (round to nearest 30 min, compute end-of-day, format for display). Tree-shakeable — only imported functions ship to the client. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Turbopack (built into Next.js 16) | Dev server bundler | Stable and default in Next.js 16. 10-14x faster startup than webpack. No configuration needed. |
| Prisma Studio | GUI database inspector | Ships with Prisma. Useful for manually approving/declining bookings during development before the backoffice UI exists. |
| ESLint + Prettier | Linting and formatting | Scaffolded automatically by `create-next-app`. No custom config needed for a project this size. |

---

## Installation

```bash
# Scaffold
npx create-next-app@latest dott-scheduler --ts --tailwind --eslint --app

cd dott-scheduler

# UI
npx shadcn@latest init

# Database & ORM
npm install @prisma/client @prisma/adapter-better-sqlite3
npm install -D prisma @types/better-sqlite3

# Auth (backoffice)
npm install better-auth

# Email
npm install resend react-email @react-email/components

# Calendar & dates
npm install react-big-calendar date-fns react-big-calendar/lib/localizers/date-fns

# Form validation
npm install react-hook-form zod @hookform/resolvers
```

---

## Alternatives Considered

| Category | Recommended | Alternative | When to Use Alternative |
|----------|-------------|-------------|-------------------------|
| Database | SQLite | PostgreSQL (via Neon) | If the coworking space plans to expand to multiple rooms, multiple locations, or high-concurrency booking (100+ simultaneous users). At that point, move to Neon (Vercel's native Postgres integration) with Prisma's `@prisma/adapter-pg`. The Prisma schema stays identical — only the datasource and adapter change. |
| Auth | better-auth | Hand-rolled sessions via Oslo (from lucia-auth.com) | If you want zero dependencies for auth and are comfortable writing ~60 lines of session management code. Oslo provides the primitives (password hashing via `@node-rs/argon2`, session token generation). The lucia-auth.com guides are excellent. For a single-admin backoffice, the code is genuinely short. |
| Auth | better-auth | Auth.js (NextAuth) | If you later need OAuth ("Sign in with Google") for admin access. Auth.js is excellent for OAuth flows. Do NOT use it for email/password — it intentionally limits credentials support. |
| Calendar | react-big-calendar | FullCalendar (`@fullcalendar/react`) | If you need more advanced features like recurring events, resource views (multiple rooms), or drag-to-create. FullCalendar is more feature-complete but heavier (larger bundle) and has a more complex licensing model for some features. |
| Calendar | react-big-calendar | react-day-picker (shadcn Calendar) | If the booking flow were "pick a date, then pick a time slot from a list." That's a date-picker pattern. This project shows a live calendar with occupied/free time blocks — that's an event-calendar pattern. |
| Email | Resend + React Email | Nodemailer + SMTP | If you need to avoid a third-party email service entirely and already have an SMTP provider (e.g., company Exchange/Gmail). Nodemailer is battle-tested but adds SMTP configuration complexity and deliverability risk (especially Gmail). |
| Email | Resend + React Email | SendGrid | If the coworking space needs marketing email campaigns, advanced analytics dashboards, or high-volume sending (1000s/day). SendGrid's free tier is limited to 100 emails/day for only 60 days, then requires a paid plan. Resend's free tier is 100/day permanently. |
| Styling | Tailwind CSS v4 | CSS Modules | If the design system needs strict encapsulation and the team is uncomfortable with utility classes. For a single-developer or small-team project deploying a booking site, Tailwind's speed advantage is decisive. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Lucia v3 (`lucia` npm package) | Officially deprecated March 2025. No longer maintained. Adapters removed. Using it means pulling in dead code with no bug fixes or security patches. | better-auth for a library, or hand-rolled sessions via Oslo if you prefer zero dependencies. |
| Auth.js / NextAuth for email+password | The library intentionally limits credentials provider to JWT-only sessions and actively discourages password auth in its docs. You'll fight the framework to build a simple login form. | better-auth (has `emailAndPassword: { enabled: true }` as a single config line). |
| PostgreSQL for this project's current scope | A single meeting room with low concurrency does not need a database server. PostgreSQL adds: a cloud database bill, connection pooling configuration, cold-start latency on serverless, and operational complexity that provides zero benefit at this scale. | SQLite via `@prisma/adapter-better-sqlite3`. Migrate to PostgreSQL if/when concurrency or multi-room requirements materialize. |
| react-day-picker as the main calendar view | It is a date picker component (select a date). This project needs a time-block calendar view (see which hours are free). Using a date picker for this forces you to build the time-grid layout yourself. | react-big-calendar (purpose-built event/scheduling calendar). |
| Moment.js | 70KB+ bundle size, unmaintained (maintenance mode since 2020). react-big-calendar supports multiple localizers — use date-fns. | date-fns (tree-shakeable, actively maintained, ESM-first). |
| Next.js Pages Router | App Router is stable, the standard, and the only routing system receiving new features in Next.js 16. Pages Router is legacy. | App Router (default in `create-next-app`). |

---

## Stack Patterns by Variant

**If the coworking space later adds online payment:**
- Add Stripe via the `stripe` Node.js SDK and `@stripe/stripe-js` (client)
- Add a webhook route at `/api/stripe` to handle payment confirmations
- This does NOT change the database schema — add a `paymentStatus` field to the Booking model

**If the coworking space expands to multiple rooms:**
- Migrate database from SQLite to PostgreSQL (Neon on Vercel)
- Change Prisma datasource from `sqlite` to `postgresql`
- Change adapter from `@prisma/adapter-better-sqlite3` to `@prisma/adapter-pg`
- Add a `Room` model to the Prisma schema; add `roomId` foreign key to `Booking`
- Switch calendar to FullCalendar for resource-view support

**If admin access needs to be shared with multiple staff:**
- better-auth already supports multiple users — no library change needed
- Add user management routes under `/backoffice/users`

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| Next.js 16.1.6 | React 19.2, Tailwind CSS 4.x, TypeScript 5.9.x | Turbopack stable and default. Do not downgrade to webpack. |
| Prisma 7.3.0 | Node.js 20.19+, TypeScript 5.4.0+ | Node.js 18 is NOT supported. Use `globalThis` singleton pattern in Next.js. |
| `@prisma/adapter-better-sqlite3` | Prisma 7.x, better-sqlite3 (pinned 12.4.1) | Known bug in SQLite 3.51.0 — Prisma pins the version. Do not override unless you have a specific reason. |
| better-auth 1.4.18 | Next.js 16, any database (uses its own session table) | Use the `nextCookies` plugin — without it, cookies are not set in Server Actions. |
| React Email 5.2.5 | React 19.2, Next.js 16, Tailwind CSS 4 | Must update `@react-email/components` in lockstep with `react-email`. |
| react-big-calendar 1.19.4 | date-fns 4.x (via DateFnsLocalizer) | Do NOT use the Moment.js localizer. Import `DateFnsLocalizer` from `react-big-calendar/lib/localizers/date-fns`. |
| Zod 4.3.6 | React Hook Form 7.71.1 (via `@hookform/resolvers`) | Zod 4 is a major version — do not mix with Zod 3 schemas. |
| shadcn/ui | Tailwind CSS 4, Next.js 15+ | If migrating from Tailwind 3: replace `tailwindcss-animate` plugin with `tw-animate-css`. |

---

## Sources

- **Next.js 16.1.6** — [github.com/vercel/next.js/releases/latest](https://github.com/vercel/next.js/releases/latest) — verified latest stable release
- **Prisma 7.3.0** — [github.com/prisma/prisma/releases/tag/7.3.0](https://github.com/prisma/prisma/releases/tag/7.3.0) — verified version, SQLite adapter compatibility, Node.js 20.19+ requirement
- **Prisma + SQLite setup** — [prisma.io/docs/getting-started/prisma-orm/quickstart/sqlite](https://www.prisma.io/docs/getting-started/prisma-orm/quickstart/sqlite) — official quickstart
- **Prisma + Next.js singleton pattern** — [prisma.io/docs/guides/nextjs](https://www.prisma.io/docs/guides/nextjs) — official integration guide
- **better-auth 1.4.18** — [github.com/better-auth/better-auth/releases/latest](https://github.com/better-auth/better-auth/releases/latest) — verified latest release
- **better-auth + Next.js** — [better-auth.com/docs/integrations/next](https://www.better-auth.com/docs/integrations/next) — official Next.js integration docs
- **Lucia v3 deprecation** — [github.com/lucia-auth/lucia/issues/1787](https://github.com/lucia-auth/lucia/issues/1787) — official deprecation notice, March 2025
- **Resend SDK 6.9.1** — [github.com/resend/resend-node/releases](https://github.com/resend/resend-node/releases) — verified latest release
- **React Email 5.2.5** — [github.com/resend/react-email/releases/latest](https://github.com/resend/react-email/releases/latest) — verified latest release; Tailwind 4 + React 19.2 + Next.js 16 confirmed
- **react-big-calendar 1.19.4** — [github.com/jquense/react-big-calendar/releases](https://github.com/jquense/react-big-calendar/releases) — verified latest release
- **Tailwind CSS 4.1.18** — [github.com/tailwindlabs/tailwindcss/releases/latest](https://github.com/tailwindlabs/tailwindcss/releases/latest) — verified latest release
- **Zod 4.3.6** — [github.com/colinhacks/zod/releases/latest](https://github.com/colinhacks/zod/releases/latest) — verified latest release
- **React Hook Form 7.71.1** — [github.com/react-hook-form/react-hook-form/releases/latest](https://github.com/react-hook-form/react-hook-form/releases/latest) — verified latest release
- **shadcn/ui + Next.js** — [ui.shadcn.com/docs/installation/next](https://ui.shadcn.com/docs/installation/next) — official installation guide
- **Neon vs Supabase (database hosting context)** — [vercel.com/docs/postgres](https://vercel.com/docs/postgres) — Vercel's current Postgres offering (Neon-backed); documented as fallback if SQLite proves insufficient

---
*Stack research for: dott-scheduler — meeting room booking system*
*Researched: 2026-02-04*
