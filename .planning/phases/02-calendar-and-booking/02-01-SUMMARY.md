---
phase: 02-calendar-and-booking
plan: 01
subsystem: booking-ui
tags: [react-big-calendar, pricing, server-actions, timezone]

dependency-graph:
  requires:
    - "01-01: Next.js scaffold, Prisma setup"
    - "01-02: Timezone utilities (toBrussels, SPACE_TZ)"
  provides:
    - "BookingCalendar component with weekly view"
    - "getWeekBookings server action for event fetching"
    - "Pricing utilities (EUR 10/hr)"
  affects:
    - "02-02: Booking form will integrate with calendar"
    - "02-03: Booking page will compose calendar + form"

tech-stack:
  added:
    - "react-big-calendar@1.19.4"
    - "@types/react-big-calendar (dev)"
  patterns:
    - "date-fns localizer for calendar"
    - "Brussels timezone display via toBrussels wrapper"
    - "Server actions for data fetching"

key-files:
  created:
    - "lib/pricing.ts"
    - "app/actions/bookings.ts"
    - "app/components/booking-calendar.tsx"
  modified:
    - "package.json"
    - "package-lock.json"

decisions:
  - key: "pricing-model"
    choice: "EUR 10/hour flat rate, no decimals for whole amounts"
    rationale: "Simple hourly pricing. VAT deferred to Phase 4."
  - key: "calendar-library"
    choice: "react-big-calendar with date-fns localizer"
    rationale: "Mature library, good date-fns integration, week view support"
  - key: "event-styling"
    choice: "Amber for PENDING, green for APPROVED, blue for selection"
    rationale: "Clear visual distinction for booking states"

metrics:
  duration: "2 min"
  completed: "2026-02-05"
---

# Phase 02 Plan 01: Calendar and Pricing Utilities Summary

**One-liner:** react-big-calendar weekly view with Brussels timezone, EUR 10/hr pricing, and bookings fetch server action.

## What Was Built

### 1. Pricing Utilities (`lib/pricing.ts`)
- `PRICE_PER_HOUR_EUR = 10` constant
- `calculateBookingPrice(startTime, endTime)` - duration-based pricing
- `formatPrice(amount)` - returns "EUR X excl. VAT" format

### 2. Bookings Server Action (`app/actions/bookings.ts`)
- `getWeekBookings(weekOf)` - fetches PENDING/APPROVED bookings for a week
- Returns `BookingEvent[]` compatible with react-big-calendar
- Uses Brussels timezone for week boundary calculation
- Queries via Prisma with status filter

### 3. Calendar Component (`app/components/booking-calendar.tsx`)
- Week view with Monday start
- Business hours: 9am-8pm
- 30-minute time slots (step=30, timeslots=2)
- Brussels timezone display via `toBrussels` wrapper
- Color coding:
  - Amber (#fbbf24) for PENDING bookings
  - Green (#22c55e) for APPROVED bookings
  - Blue (#3b82f6) for user selection
- Selectable slots with `onSelectSlot` callback

## Key Implementation Details

### Timezone Handling
Events from the server (UTC) are converted to Brussels time for display:
```typescript
const brusselsEvents = events.map((event) => ({
  ...event,
  start: toBrussels(event.start),
  end: toBrussels(event.end),
}));
```

### Week Boundary Calculation
Server action uses date-fns with Brussels timezone:
```typescript
const inBrussels = new TZDate(weekOf, SPACE_TZ);
const weekStart = startOfWeek(inBrussels, { weekStartsOn: 1 });
const weekEnd = endOfWeek(inBrussels, { weekStartsOn: 1 });
```

## Commits

| Hash | Message |
|------|---------|
| 7ca324b | feat(02-01): install react-big-calendar and add pricing utilities |
| 55b6e72 | feat(02-01): add getWeekBookings server action |
| 23a05be | feat(02-01): add BookingCalendar weekly view component |

## Deviations from Plan

None - plan executed exactly as written.

## Observations

**Pre-existing issue noted:** `lib/schemas/booking.ts` has a TypeScript error related to Zod 4 API changes. This file is untracked and appears to be a work-in-progress from a future plan. Does not affect this plan's deliverables. The Next.js build succeeds (148 lines component, all exports verified).

## Next Phase Readiness

**Ready for 02-02:** Calendar component is ready to be integrated with the booking form. The form will use `selectedSlot` prop to receive the user's time selection and submit to the server action.

**Dependencies satisfied:**
- Calendar displays existing bookings
- Slot selection callback available
- Pricing utilities ready for form display
