"use server";

// Server action for fetching bookings.
// Used by the calendar component to display existing reservations.

import { prisma } from "@/lib/prisma";
import { TZDate } from "@date-fns/tz";
import { startOfWeek, endOfWeek } from "date-fns";
import { SPACE_TZ } from "@/lib/tz";

/**
 * Calendar event format compatible with react-big-calendar.
 */
export interface BookingEvent {
  id: number;
  title: string;
  start: Date;
  end: Date;
  status: "PENDING" | "APPROVED";
}

/**
 * Fetch all bookings for a given week.
 * Returns events formatted for react-big-calendar.
 *
 * @param weekOf - Any date within the desired week (will be normalized to Brussels timezone)
 * @returns Array of booking events for the week
 */
export async function getWeekBookings(weekOf: Date): Promise<BookingEvent[]> {
  // Interpret the date in Brussels timezone
  const inBrussels = new TZDate(weekOf, SPACE_TZ);

  // Calculate week boundaries (Monday start)
  const weekStart = startOfWeek(inBrussels, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(inBrussels, { weekStartsOn: 1 });

  // Convert to UTC Date objects for Prisma query
  const weekStartUtc = new Date(weekStart.toISOString());
  const weekEndUtc = new Date(weekEnd.toISOString());

  // Query bookings that are either pending or approved
  const bookings = await prisma.booking.findMany({
    where: {
      status: {
        in: ["PENDING", "APPROVED"],
      },
      startTime: {
        gte: weekStartUtc,
        lt: weekEndUtc,
      },
    },
    orderBy: {
      startTime: "asc",
    },
  });

  // Map to calendar event format
  return bookings.map((booking) => ({
    id: booking.id,
    title: booking.status === "PENDING" ? "Pending" : "Booked",
    start: booking.startTime,
    end: booking.endTime,
    status: booking.status as "PENDING" | "APPROVED",
  }));
}
