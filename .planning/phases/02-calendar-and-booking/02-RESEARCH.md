# Phase 2: Calendar and Booking - Research

**Researched:** 2026-02-05
**Domain:** Weekly calendar UI with slot selection, booking form with validation, availability queries, Server Actions
**Confidence:** HIGH (react-big-calendar patterns verified via GitHub and community examples; Zod + React Hook Form patterns verified via official docs and shadcn/ui docs; Server Actions patterns verified via Next.js official docs)

---

## Summary

Phase 2 builds the public-facing booking experience. A prospect lands on a weekly calendar, sees available/unavailable slots, selects a time, fills in company and contact details, and submits. The calendar must show Brussels timezone, enforce 9am-8pm business hours, and display pricing. The booking form must validate all fields and show the 24h cancellation policy before submission.

The standard stack is: **react-big-calendar** with the date-fns localizer for the weekly view (integrates with the existing @date-fns/tz setup from Phase 1), **React Hook Form** + **Zod** for form state and validation (already the shadcn/ui recommended pattern), and **Server Actions** for form submission. shadcn/ui provides the form field components (Input, Select, Field, FieldError) that pair with React Hook Form. The availability check is a Prisma query that detects overlapping bookings before insert.

**Primary recommendation:** Use react-big-calendar in week view with `selectable` prop and `onSelectSlot` callback for time selection. Wire the booking form through React Hook Form + Zod with a Server Action that validates server-side, checks availability, and creates the booking. Display the TZDate-wrapped events so the calendar renders in Brussels time automatically.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-big-calendar | latest (1.x) | Weekly calendar view with slot selection | Industry standard for event calendars in React. Supports date-fns localizer, week view, selectable slots, business hour constraints (min/max). |
| react-hook-form | latest (7.x) | Form state management | Minimal re-renders, uncontrolled components, pairs with Zod via @hookform/resolvers. shadcn/ui's recommended form library. |
| zod | latest (3.x) | Schema validation | TypeScript-first, same schema validates client and server. Works with safeParse for Server Actions error handling. |
| @hookform/resolvers | latest | Connect Zod to React Hook Form | Standard bridge between the two libraries. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui Field components | CLI-installed | Form field primitives (Field, FieldLabel, FieldError, Input) | Wrap all form inputs for consistent styling and accessibility |
| date-fns (already installed) | 4.1.0 | Date formatting, arithmetic | Used by react-big-calendar localizer and for slot calculations |
| @date-fns/tz (already installed) | 1.4.1 | TZDate for Brussels timezone | Wrap event times before passing to calendar; use brusselsToUTC for form submission |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| react-big-calendar | FullCalendar React | FullCalendar has more features but heavier bundle; react-big-calendar is simpler and already documented in Phase 1 research as the intended pairing with date-fns |
| react-big-calendar | shadcn/ui Calendar | shadcn Calendar is date-picker focused (single/range selection), not a week-view scheduler with time slots |
| React Hook Form | TanStack Form | TanStack Form has excellent type safety but smaller ecosystem; RHF is shadcn/ui's documented pattern |
| Zod | Yup | Zod has better TypeScript inference and smaller bundle |

**Installation:**
```bash
# Calendar
npm install react-big-calendar

# Form handling
npm install react-hook-form zod @hookform/resolvers

# shadcn/ui components (if not already installed)
npx shadcn@latest add input label button field
```

---

## Architecture Patterns

### Recommended Project Structure (Phase 2 scope)

```
app/
├── page.tsx                    # Landing page with calendar
├── actions/
│   └── booking.ts              # Server Action: createBooking
└── components/
    ├── booking-calendar.tsx    # Client component: react-big-calendar wrapper
    ├── booking-form.tsx        # Client component: React Hook Form + Zod
    └── slot-selector.tsx       # (optional) Time duration picker
lib/
├── tz.ts                       # (existing) Timezone utilities
├── prisma.ts                   # (existing) Prisma client singleton
└── schemas/
    └── booking.ts              # Zod schema for booking form
```

### Pattern 1: react-big-calendar with date-fns Localizer and TZDate

**What:** Configure react-big-calendar to use the date-fns localizer and pass TZDate-wrapped events so the calendar renders in Brussels time.

**When to use:** Always for the booking calendar component.

**Example:**
```typescript
// app/components/booking-calendar.tsx
"use client";

import { Calendar, dateFnsLocalizer, View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enGB } from "date-fns/locale/en-GB";
import { toBrussels } from "@/lib/tz";
import "react-big-calendar/lib/css/react-big-calendar.css";

const locales = { "en-GB": enGB };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface BookingEvent {
  id: number;
  title: string;
  start: Date;
  end: Date;
  status: "PENDING" | "APPROVED";
}

interface Props {
  events: BookingEvent[];
  onSelectSlot: (slotInfo: { start: Date; end: Date }) => void;
}

export function BookingCalendar({ events, onSelectSlot }: Props) {
  // Business hours: 9am-8pm Brussels time
  const minTime = new Date();
  minTime.setHours(9, 0, 0, 0);
  const maxTime = new Date();
  maxTime.setHours(20, 0, 0, 0);

  // Wrap events in Brussels timezone for display
  const brusselsEvents = events.map((e) => ({
    ...e,
    start: toBrussels(e.start),
    end: toBrussels(e.end),
  }));

  return (
    <Calendar
      localizer={localizer}
      events={brusselsEvents}
      defaultView="week"
      views={["week"]}
      selectable
      onSelectSlot={onSelectSlot}
      step={30}           // 30-minute increments
      timeslots={2}       // 2 slots per hour = 30 min each
      min={minTime}
      max={maxTime}
      style={{ height: 600 }}
      eventPropGetter={(event) => ({
        className: event.status === "PENDING" ? "bg-yellow-200" : "bg-green-200",
      })}
    />
  );
}
```

### Pattern 2: Zod Schema Shared Between Client and Server

**What:** Define the booking form schema once in a shared file. Use it for client-side validation (via @hookform/resolvers) and server-side validation (in the Server Action).

**When to use:** Every form that has both client UI and Server Action.

**Example:**
```typescript
// lib/schemas/booking.ts
import { z } from "zod";

export const bookingFormSchema = z.object({
  // Slot selection (passed from calendar)
  startTime: z.date(),
  endTime: z.date(),

  // Company details
  companyName: z.string().min(2, "Company name is required"),
  vatNumber: z
    .string()
    .regex(/^BE[01]\d{9}$/, "VAT number must be Belgian format (BE0/BE1 + 9 digits)"),

  // Contact details
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(8, "Phone number is required").max(20),

  // Policy acknowledgment
  acceptsCancellationPolicy: z.literal(true, {
    errorMap: () => ({ message: "You must accept the cancellation policy" }),
  }),
});

export type BookingFormData = z.infer<typeof bookingFormSchema>;
```

### Pattern 3: Server Action with Zod Validation and Availability Check

**What:** The Server Action validates input with safeParse, checks for overlapping bookings, and creates the booking in a transaction.

**When to use:** For the booking form submission.

**Example:**
```typescript
// app/actions/booking.ts
"use server";

import { prisma } from "@/lib/prisma";
import { bookingFormSchema, BookingFormData } from "@/lib/schemas/booking";
import { brusselsDayFromUTC } from "@/lib/tz";

export type BookingActionState = {
  success: boolean;
  message: string;
  errors?: Record<string, string[]>;
};

export async function createBooking(
  prevState: BookingActionState,
  formData: FormData
): Promise<BookingActionState> {
  // Parse form data into object
  const rawData = {
    startTime: new Date(formData.get("startTime") as string),
    endTime: new Date(formData.get("endTime") as string),
    companyName: formData.get("companyName"),
    vatNumber: formData.get("vatNumber"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    acceptsCancellationPolicy: formData.get("acceptsCancellationPolicy") === "true",
  };

  // Server-side validation
  const result = bookingFormSchema.safeParse(rawData);
  if (!result.success) {
    return {
      success: false,
      message: "Validation failed",
      errors: result.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const data = result.data;

  // Check for overlapping bookings
  // Overlap condition: existing.start < new.end AND existing.end > new.start
  const overlapping = await prisma.booking.findFirst({
    where: {
      status: { in: ["PENDING", "APPROVED"] },
      startTime: { lt: data.endTime },
      endTime: { gt: data.startTime },
    },
  });

  if (overlapping) {
    return {
      success: false,
      message: "This time slot is no longer available. Please select another.",
    };
  }

  // Create booking
  const date = brusselsDayFromUTC(data.startTime);

  try {
    await prisma.booking.create({
      data: {
        status: "PENDING",
        date,
        startTime: data.startTime,
        endTime: data.endTime,
        companyName: data.companyName,
        vatNumber: data.vatNumber,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
      },
    });

    return {
      success: true,
      message: "Booking submitted successfully! You will receive a confirmation email.",
    };
  } catch (error) {
    // Handle unique constraint violation (race condition fallback)
    if ((error as { code?: string }).code === "P2002") {
      return {
        success: false,
        message: "This time slot was just booked. Please select another.",
      };
    }
    throw error;
  }
}
```

### Pattern 4: React Hook Form with useActionState

**What:** Combine React Hook Form for client-side validation with useActionState for Server Action integration and pending state.

**When to use:** For forms that need both immediate client feedback and server submission.

**Example:**
```typescript
// app/components/booking-form.tsx
"use client";

import { useActionState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { bookingFormSchema, BookingFormData } from "@/lib/schemas/booking";
import { createBooking, BookingActionState } from "@/app/actions/booking";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

interface Props {
  selectedSlot: { start: Date; end: Date } | null;
  pricePerHour: number;
}

const initialState: BookingActionState = { success: false, message: "" };

export function BookingForm({ selectedSlot, pricePerHour }: Props) {
  const [state, formAction, pending] = useActionState(createBooking, initialState);

  const form = useForm<BookingFormData>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      companyName: "",
      vatNumber: "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      acceptsCancellationPolicy: false,
    },
  });

  if (!selectedSlot) {
    return <p>Please select a time slot on the calendar.</p>;
  }

  // Calculate duration and price
  const durationMs = selectedSlot.end.getTime() - selectedSlot.start.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  const totalPrice = durationHours * pricePerHour;

  return (
    <form action={formAction} className="space-y-4">
      {/* Hidden fields for slot data */}
      <input type="hidden" name="startTime" value={selectedSlot.start.toISOString()} />
      <input type="hidden" name="endTime" value={selectedSlot.end.toISOString()} />

      {/* Price display */}
      <div className="p-4 bg-gray-100 rounded">
        <p>Duration: {durationHours} hour(s)</p>
        <p>Price: EUR {totalPrice.toFixed(2)} (excl. VAT)</p>
      </div>

      {/* Company details */}
      <Controller
        name="companyName"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Company Name</FieldLabel>
            <Input {...field} id={field.name} aria-invalid={fieldState.invalid} />
            {fieldState.error && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="vatNumber"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>VAT Number</FieldLabel>
            <Input {...field} id={field.name} placeholder="BE0123456789" aria-invalid={fieldState.invalid} />
            {fieldState.error && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Contact details - similar pattern for firstName, lastName, email, phone */}

      {/* Cancellation policy */}
      <Controller
        name="acceptsCancellationPolicy"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <div className="flex items-center gap-2">
              <Checkbox
                id={field.name}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
              <FieldLabel htmlFor={field.name}>
                I accept the 24-hour cancellation policy
              </FieldLabel>
              <input type="hidden" name={field.name} value={field.value ? "true" : "false"} />
            </div>
            {fieldState.error && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Server errors */}
      {state.message && !state.success && (
        <p className="text-red-600">{state.message}</p>
      )}
      {state.success && (
        <p className="text-green-600">{state.message}</p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Submitting..." : "Book Now"}
      </Button>
    </form>
  );
}
```

### Anti-Patterns to Avoid

- **Storing local time in the database:** Always store UTC. Use brusselsToUTC() when converting form input to storage format.
- **Skipping server-side validation:** Client validation can be bypassed. Always validate with Zod in the Server Action.
- **Using API routes instead of Server Actions:** Server Actions are the current Next.js pattern for form handling. They provide better progressive enhancement and simpler code.
- **Checking availability without holding a lock:** The unique constraint on `[date, startTime]` is the safety net, but checking availability before insert reduces user frustration from conflict errors.
- **Using moment.js with react-big-calendar:** The project uses date-fns. Mixing moment.js adds bundle bloat and timezone handling inconsistencies.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Weekly calendar with time slots | Custom grid with divs and click handlers | react-big-calendar | Handles DST, scrolling, event overlap display, keyboard navigation |
| Form validation | Manual if/else checks on each field | Zod schema + safeParse | Type-safe, same schema works client and server, produces structured errors |
| Form state management | useState for each field | React Hook Form | Minimal re-renders, built-in dirty/touched tracking, integrates with Zod |
| Loading/pending state | Custom useState + try/catch | useActionState | React's official pattern, handles edge cases like rapid resubmission |
| Overlap detection query | Manual date arithmetic | Prisma where clause with lt/gt | The standard overlap formula: `start < newEnd AND end > newStart` |
| Belgian VAT format validation | Manual string parsing | Zod regex `/^BE[01]\d{9}$/` | Matches official format; can add checksum validation later if needed |

**Key insight:** Calendar UIs and form validation are solved problems with well-tested libraries. Hand-rolling leads to edge cases around DST, timezone display, concurrent submissions, and accessibility.

---

## Common Pitfalls

### Pitfall 1: Calendar Shows Wrong Time Due to Missing TZDate Wrapper

**What goes wrong:** Events display at the wrong hour because react-big-calendar receives UTC timestamps but renders them as local time.

**Why it happens:** The calendar interprets Date objects in the browser's local timezone, not the space's timezone.

**How to avoid:** Always wrap event start/end times with `toBrussels()` before passing to the calendar. The TZDate instances carry the timezone context.

**Warning signs:** Bookings appear shifted by 1-2 hours depending on the user's browser timezone vs. Brussels.

### Pitfall 2: Form Submission Creates Duplicate Bookings

**What goes wrong:** Two users submit for the same slot simultaneously; both succeed because availability check runs before insert.

**Why it happens:** The check-then-insert pattern has a race window. TOCTOU (time-of-check to time-of-use) vulnerability.

**How to avoid:** The `@@unique([date, startTime])` constraint is the definitive guard. In the Server Action, catch the Prisma P2002 error (unique constraint violation) and return a user-friendly message.

**Warning signs:** Occasional errors in logs about unique constraint violations, or worse, overlapping bookings in the database.

### Pitfall 3: Zod Schema Not Validating on Server

**What goes wrong:** Invalid data reaches the database because server-side validation was forgotten or formData parsing was incorrect.

**Why it happens:** Developer relies on client-side React Hook Form validation and forgets the Server Action also needs explicit validation.

**How to avoid:** Always call `schema.safeParse()` at the start of every Server Action. Return early with error state if validation fails.

**Warning signs:** Database has records with empty required fields or malformed VAT numbers.

### Pitfall 4: min/max Props Don't Respect Timezone

**What goes wrong:** The calendar's business hours (9am-8pm) shift during DST transitions or show wrong hours.

**Why it happens:** min/max are Date objects interpreted in browser local time. If the browser is not in Brussels timezone, the hours shift.

**How to avoid:** Create min/max as TZDate objects in Brussels timezone, or accept that the visual boundaries may be slightly off for non-Brussels users (acceptable for this project since the space is in Brussels).

**Warning signs:** During DST week, the calendar shows 8am-7pm or 10am-9pm instead of 9am-8pm.

### Pitfall 5: Duration Calculation Off by One Slot

**What goes wrong:** A user selects 10:00-11:30 but the system records 10:00-11:00 or 10:00-12:00.

**Why it happens:** Confusion between slot boundaries and duration. The onSelectSlot callback returns the start of the first selected slot and the start of the slot after the last selected slot.

**How to avoid:** Trust the `slotInfo.start` and `slotInfo.end` values from onSelectSlot. They represent the actual boundaries. Do not add/subtract slot increments.

**Warning signs:** Bookings are always 30 minutes shorter or longer than expected.

---

## Code Examples

### Availability Query (Overlap Detection)

```typescript
// Source: Prisma date range filtering best practices
// Check if any PENDING or APPROVED booking overlaps with the requested slot

const overlapping = await prisma.booking.findFirst({
  where: {
    status: { in: ["PENDING", "APPROVED"] },
    // Overlap condition: existing.start < new.end AND existing.end > new.start
    AND: [
      { startTime: { lt: requestedEndTime } },
      { endTime: { gt: requestedStartTime } },
    ],
  },
});

if (overlapping) {
  // Slot is not available
}
```

### Fetching Events for Calendar Display

```typescript
// Fetch all bookings for the visible week (server component or action)
import { startOfWeek, endOfWeek } from "date-fns";
import { TZDate } from "@date-fns/tz";
import { SPACE_TZ } from "@/lib/tz";

export async function getWeekBookings(weekOf: Date) {
  // Calculate week boundaries in Brussels time
  const brusselsDate = new TZDate(weekOf, SPACE_TZ);
  const weekStart = startOfWeek(brusselsDate, { weekStartsOn: 1 }); // Monday
  const weekEnd = endOfWeek(brusselsDate, { weekStartsOn: 1 });

  // Convert to UTC for database query
  const startUTC = new Date(weekStart.toISOString());
  const endUTC = new Date(weekEnd.toISOString());

  const bookings = await prisma.booking.findMany({
    where: {
      status: { in: ["PENDING", "APPROVED"] },
      startTime: { gte: startUTC, lt: endUTC },
    },
    select: {
      id: true,
      status: true,
      startTime: true,
      endTime: true,
    },
  });

  return bookings.map((b) => ({
    id: b.id,
    title: b.status === "PENDING" ? "Pending" : "Booked",
    start: b.startTime,
    end: b.endTime,
    status: b.status,
  }));
}
```

### Slot Duration Validation

```typescript
// Validate that selected slot meets business rules
// Minimum 60 minutes, increments of 30 minutes, within 9am-8pm

import { differenceInMinutes, getHours, getMinutes } from "date-fns";
import { toBrussels } from "@/lib/tz";

export function validateSlotSelection(start: Date, end: Date): string | null {
  const startBrussels = toBrussels(start);
  const endBrussels = toBrussels(end);

  // Check minimum duration (60 minutes)
  const durationMinutes = differenceInMinutes(endBrussels, startBrussels);
  if (durationMinutes < 60) {
    return "Minimum booking duration is 1 hour";
  }

  // Check 30-minute increments
  if (durationMinutes % 30 !== 0) {
    return "Duration must be in 30-minute increments";
  }

  // Check business hours (9am-8pm)
  const startHour = getHours(startBrussels);
  const startMinute = getMinutes(startBrussels);
  const endHour = getHours(endBrussels);
  const endMinute = getMinutes(endBrussels);

  if (startHour < 9 || (startHour === 9 && startMinute < 0)) {
    return "Booking cannot start before 9:00 AM";
  }

  if (endHour > 20 || (endHour === 20 && endMinute > 0)) {
    return "Booking cannot end after 8:00 PM";
  }

  return null; // Valid
}
```

### Price Calculation Helper

```typescript
// lib/pricing.ts
export const PRICE_PER_HOUR_EUR = 10;

export function calculateBookingPrice(startTime: Date, endTime: Date): number {
  const durationMs = endTime.getTime() - startTime.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  return durationHours * PRICE_PER_HOUR_EUR;
}

export function formatPrice(amount: number): string {
  return `EUR ${amount.toFixed(2)} excl. VAT`;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| API routes for form submission | Server Actions with useActionState | Next.js 14+ (stable in 15+) | Simpler code, progressive enhancement, no manual fetch calls |
| Custom form state with useState | React Hook Form | Stable for years | Less boilerplate, better performance, built-in validation integration |
| shadcn `<Form>` wrapper component | Direct `<Field>` + `<Controller>` pattern | shadcn/ui 2025 | More flexibility, supports both React Hook Form and TanStack Form |
| useFormState hook | useActionState hook | React 19 | Renamed for clarity; same functionality |
| moment.js for calendar localization | date-fns localizer | react-big-calendar trend | Smaller bundle, works with existing date-fns setup |

**Deprecated/outdated:**
- `useFormState` from 'react-dom': Renamed to `useActionState` from 'react' in React 19
- shadcn `<Form>` component: Still works but `<Field>` is the forward path
- API routes for form handling: Server Actions are preferred for form submissions

---

## Open Questions

1. **Soft-hold behavior for PENDING bookings**
   - What we know: STATE.md notes this needs to be decided. Research from Phase 1 recommends soft-hold with 24h auto-release.
   - What's unclear: Whether the 24h auto-release logic should be implemented in Phase 2 or deferred.
   - Recommendation: For Phase 2, implement soft-hold (PENDING blocks the slot). The auto-release can be a Phase 3 enhancement or handled manually by the operator in Phase 4.

2. **VAT number checksum validation**
   - What we know: Belgian VAT numbers have a checksum (modulo 97). The regex pattern validates format but not checksum.
   - What's unclear: Whether strict checksum validation is required for MVP.
   - Recommendation: Use regex validation for Phase 2 (catches typos). Add checksum validation or VIES API lookup as a future enhancement.

3. **react-big-calendar CSS customization**
   - What we know: The library requires importing its CSS. It provides SASS files for customization.
   - What's unclear: How much styling customization is needed to match the project design.
   - Recommendation: Start with the default CSS import. Customize via Tailwind overrides or custom CSS as needed during implementation.

---

## Sources

### Primary (HIGH confidence)
- [Next.js Forms Guide](https://nextjs.org/docs/app/guides/forms) - Server Actions, useActionState, Zod validation patterns
- [React useActionState Reference](https://react.dev/reference/react/useActionState) - Official hook documentation
- [Zod API Documentation](https://zod.dev/api) - String validation, safeParse, error handling
- [shadcn/ui React Hook Form Guide](https://ui.shadcn.com/docs/forms/react-hook-form) - Field component, Controller pattern, Zod integration
- [Prisma Date Range Filtering](https://github.com/prisma/prisma/discussions/22023) - lt/gt query patterns for overlap detection

### Secondary (MEDIUM confidence)
- [react-big-calendar GitHub README](https://github.com/jquense/react-big-calendar/blob/master/README.md) - date-fns localizer setup, basic props
- [react-big-calendar min/max Issues](https://github.com/jquense/react-big-calendar/issues/550) - Business hours configuration patterns
- [Belgian VAT Regex Patterns](https://github.com/mnestorov/regex-patterns) - Format validation for BE VAT numbers
- [React Hook Form with Zod Guide 2026](https://dev.to/marufrahmanlive/react-hook-form-with-zod-complete-guide-for-2026-1em1) - Complete setup walkthrough

### Tertiary (LOW confidence)
- Various community CodeSandbox examples for react-big-calendar selectable slots - implementation patterns but not official docs

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - react-big-calendar is the documented calendar choice from Phase 1; React Hook Form + Zod is shadcn/ui's official pattern; Server Actions are Next.js's official form handling approach
- Architecture: HIGH - Patterns derived from official Next.js docs, shadcn/ui docs, and verified community examples
- Pitfalls: MEDIUM - DST issues with min/max are documented in GitHub issues; race condition handling is standard database pattern; timezone wrapper requirement is logical but not explicitly documented for this exact setup

**Research date:** 2026-02-05
**Valid until:** 2026-03-05 (Libraries are stable; 30-day window appropriate. Re-check if react-big-calendar or React Hook Form release major versions.)
