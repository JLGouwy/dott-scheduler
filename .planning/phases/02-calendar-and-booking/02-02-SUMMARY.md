---
phase: 02-calendar-and-booking
plan: 02
subsystem: booking
tags: [react-hook-form, zod, validation, forms, shadcn]
dependency-graph:
  requires: [01-01, 01-02, 02-01]
  provides: [booking-form, booking-validation-schema, shadcn-ui-components]
  affects: [02-03]
tech-stack:
  added: [react-hook-form, zod, "@hookform/resolvers"]
  patterns: [zodResolver-validation, controlled-checkbox, form-field-wrapper]
key-files:
  created:
    - lib/schemas/booking.ts
    - app/components/booking-form.tsx
    - components/ui/input.tsx
    - components/ui/label.tsx
    - components/ui/button.tsx
    - components/ui/checkbox.tsx
    - components/ui/field.tsx
  modified:
    - package.json
    - package-lock.json
decisions:
  - id: zod-4-transforms
    summary: "Use z.string().transform() for date fields to handle Zod 4 coercion typing"
    reason: "Zod 4's z.coerce.date() infers unknown as input type, breaking zodResolver compatibility"
metrics:
  duration: "3 min"
  completed: "2026-02-05"
---

# Phase 02 Plan 02: Booking Form and Validation Summary

**One-liner:** React Hook Form booking form with Zod validation for company/contact details and cancellation policy acceptance.

## What Was Built

### Zod Validation Schema (lib/schemas/booking.ts)

- Validates slot selection (startTime, endTime as ISO strings transformed to Date)
- Company details: companyName (min 2 chars), vatNumber (Belgian BE0/BE1 + 9 digits regex)
- Contact details: firstName, lastName, email, phone with length constraints
- Cancellation policy: z.literal(true) requiring explicit acceptance
- Exports both `BookingFormInput` (for form defaults) and `BookingFormData` (for onSubmit)

### shadcn/ui Components (components/ui/)

- Input: Text input with focus ring and validation states
- Label: Accessible label with radix-ui primitives
- Button: Variant-based button with disabled states
- Checkbox: Radix checkbox with check indicator
- Field: Custom wrapper providing data-invalid styling, FieldLabel, and FieldError

### BookingForm Component (app/components/booking-form.tsx)

- Client component with "use client" directive
- Displays selected slot with Brussels timezone formatting via formatSlot()
- Shows price breakdown: "{hours} hour(s) x EUR 10 = {total}"
- Hidden inputs pass startTime/endTime as ISO strings
- Form sections: Company Details, Contact Details, Cancellation Policy
- Inline validation errors via FieldError component
- Submit button with loading/disabled states
- Error and success message display areas

## Key Implementation Details

### Zod 4 Compatibility

The project uses Zod 4.x which has different typing for coercion. Instead of `z.coerce.date()`, we use:

```typescript
startTime: z.string().transform((val) => new Date(val)),
```

This provides proper TypeScript inference where:
- `BookingFormInput` has `startTime: string` (form input)
- `BookingFormData` has `startTime: Date` (after validation)

### Form Type Handling

```typescript
useForm<BookingFormInput, unknown, BookingFormData>({
  resolver: zodResolver(bookingFormSchema),
  // ...
})
```

This ensures proper typing for both form values and the validated onSubmit data.

### Checkbox Controlled Pattern

The cancellation policy checkbox uses controlled state via watch/setValue since Zod requires literal `true` for validation:

```typescript
const acceptsCancellationPolicy = watch("acceptsCancellationPolicy");
// ...
onCheckedChange={(checked) => {
  setValue("acceptsCancellationPolicy", checked === true ? true : (false as unknown as true));
}}
```

## Commits

| Hash | Type | Description |
|------|------|-------------|
| 8f3ecd9 | chore | Install form libraries and add shadcn/ui components |
| 9fbea28 | feat | Add Zod booking validation schema |
| 5b11775 | feat | Create booking form component with validation |

## Verification Results

- `npm run build` - Success
- TypeScript compilation - No errors
- All shadcn/ui components present in components/ui/
- BookingForm exports from app/components/booking-form.tsx
- zodResolver(bookingFormSchema) pattern verified
- calculateBookingPrice/formatPrice imports verified
- Form component: 269 lines (exceeds 100 min)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Zod 4 coercion typing incompatibility**

- **Found during:** Task 3
- **Issue:** `z.coerce.date()` in Zod 4 infers `unknown` as input type, breaking zodResolver type compatibility
- **Fix:** Changed to `z.string().transform((val) => new Date(val))` and exported separate `BookingFormInput` type
- **Files modified:** lib/schemas/booking.ts, app/components/booking-form.tsx
- **Commit:** 5b11775

**2. [Rule 1 - Bug] Zod 4 literal error message API**

- **Found during:** Task 2
- **Issue:** Zod 4 uses `{ message: ... }` not `{ errorMap: ... }` for z.literal custom errors
- **Fix:** Updated to `z.literal(true, { message: "..." })`
- **Files modified:** lib/schemas/booking.ts
- **Commit:** 9fbea28

## Next Phase Readiness

Ready for Plan 03 (Booking Server Action):
- BookingForm component ready to accept onSubmit callback
- BookingFormData type available for server action parameter
- Form passes validated Date objects for startTime/endTime
- All company/contact fields validated client-side before submission
