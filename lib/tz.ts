// lib/tz.ts
// Timezone utilities for UTC storage with Brussels (CET/CEST) display.
// See: .planning/phases/01-foundation/01-RESEARCH.md

import { TZDate } from "@date-fns/tz";
import { format, startOfDay } from "date-fns";

/**
 * IANA timezone identifier for the coworking space.
 * Always use this constant - never hardcode "CET" or "CEST" (those are
 * abbreviations, not valid timezone identifiers for DST transitions).
 */
export const SPACE_TZ = "Europe/Brussels";

/**
 * Convert a UTC Date (e.g., from Prisma) to a TZDate in Brussels timezone.
 * The returned TZDate can be passed to any date-fns function or to
 * react-big-calendar events for correct Brussels-time display.
 */
export function toBrussels(utcDate: Date): TZDate {
  return new TZDate(utcDate, SPACE_TZ);
}

/**
 * Derive the Brussels calendar day from a UTC startTime.
 * Used to populate the `date` column in the Booking model.
 *
 * Returns a Date representing midnight Brussels time (expressed as UTC).
 * This ensures the unique constraint @@unique([date, startTime]) groups
 * bookings by Brussels day, not UTC day.
 *
 * Example: A booking at 23:30 Brussels on Tuesday is stored with a `date`
 * of Tuesday midnight Brussels, even though in UTC it might be a different day.
 */
export function brusselsDayFromUTC(utcStartTime: Date): Date {
  const inBrussels = new TZDate(utcStartTime, SPACE_TZ);
  // startOfDay in Brussels context gives midnight Brussels
  const midnightBrussels = startOfDay(inBrussels);
  // Convert back to a plain Date (UTC representation)
  return new Date(midnightBrussels.toISOString());
}

/**
 * Convert Brussels local time components to a UTC Date for storage.
 *
 * Use this when accepting time input from the user (e.g., booking form).
 * The user sees and enters times in Brussels; we store in UTC.
 */
export function brusselsToUTC(
  year: number,
  month: number, // 0-indexed (0 = January)
  day: number,
  hours: number,
  minutes: number,
): Date {
  const tzDate = new TZDate(year, month, day, hours, minutes, 0, SPACE_TZ);
  return new Date(tzDate.toISOString());
}

/**
 * Get the short timezone name (CET or CEST) for a given date.
 * Uses Intl.DateTimeFormat which correctly returns CET/CEST for Europe/Brussels.
 */
function getTimezoneLabel(date: Date): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: SPACE_TZ,
    timeZoneName: "short",
  });
  const parts = formatter.formatToParts(date);
  const tzPart = parts.find((p) => p.type === "timeZoneName");
  return tzPart?.value ?? "CET";
}

/**
 * Format a time slot for user-facing display with timezone label.
 *
 * Examples:
 *   formatSlot(startUtc, endUtc)
 *     => "15 July 2026, 10:00-11:30 CEST"
 */
export function formatSlot(startUtc: Date, endUtc: Date): string {
  const start = toBrussels(startUtc);
  const end = toBrussels(endUtc);
  const dateStr = format(start, "d MMMM yyyy");
  const startTime = format(start, "HH:mm");
  const endTime = format(end, "HH:mm");
  const tzLabel = getTimezoneLabel(startUtc);
  return `${dateStr}, ${startTime}-${endTime} ${tzLabel}`;
}

/**
 * Format a date for display with explicit timezone label.
 * Flexible formatting for various UI contexts.
 *
 * For timezone label, use {tz} placeholder which will be replaced with CET/CEST.
 * Example: formatForDisplay(date, "d MMMM yyyy, HH:mm {tz}")
 *   => "15 July 2026, 10:00 CEST"
 *
 * Note: date-fns zzz token produces GMT+N, so we use Intl for the label.
 */
export function formatForDisplay(utcDate: Date, pattern: string): string {
  const zoned = toBrussels(utcDate);
  const formatted = format(zoned, pattern.replace("{tz}", ""));
  if (pattern.includes("{tz}")) {
    const tzLabel = getTimezoneLabel(utcDate);
    return formatted.replace(/\s*$/, "") + " " + tzLabel;
  }
  return formatted;
}
