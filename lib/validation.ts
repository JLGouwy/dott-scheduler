import { differenceInMinutes, getHours, getMinutes } from "date-fns";
import { toBrussels } from "@/lib/tz";

/**
 * Validate that a selected time slot meets business rules:
 * - BOOK-02: Minimum 60 minutes duration
 * - BOOK-03: Duration in 30-minute increments
 * - BOOK-04: Within 9am-8pm business hours
 * - BOOK-01: Start time on hour or half-hour
 *
 * Returns null if valid, or an error message string if invalid.
 */
export function validateSlotSelection(start: Date, end: Date): string | null {
  const startBrussels = toBrussels(start);
  const endBrussels = toBrussels(end);

  // Check minimum duration (60 minutes) - BOOK-02
  const durationMinutes = differenceInMinutes(endBrussels, startBrussels);
  if (durationMinutes < 60) {
    return "Minimum booking duration is 1 hour";
  }

  // Check 30-minute increments - BOOK-03
  if (durationMinutes % 30 !== 0) {
    return "Duration must be in 30-minute increments";
  }

  // Check start time on hour or half-hour - BOOK-01
  const startMinute = getMinutes(startBrussels);
  if (startMinute !== 0 && startMinute !== 30) {
    return "Start time must be on the hour or half-hour";
  }

  // Check business hours (9am-8pm) - BOOK-04
  const startHour = getHours(startBrussels);
  const endHour = getHours(endBrussels);
  const endMinute = getMinutes(endBrussels);

  if (startHour < 9) {
    return "Booking cannot start before 9:00 AM";
  }

  // End time can be exactly 20:00, but not after
  if (endHour > 20 || (endHour === 20 && endMinute > 0)) {
    return "Booking cannot end after 8:00 PM";
  }

  return null; // Valid
}
