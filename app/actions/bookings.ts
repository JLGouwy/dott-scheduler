"use server";

// Server actions for booking management.
// - getWeekBookings: Fetch bookings for calendar display
// - createBooking: Submit a new booking with validation

import { prisma } from "@/lib/prisma";
import { TZDate } from "@date-fns/tz";
import { startOfWeek, endOfWeek } from "date-fns";
import { SPACE_TZ, brusselsDayFromUTC } from "@/lib/tz";
import { bookingFormSchema } from "@/lib/schemas/booking";
import { validateSlotSelection } from "@/lib/validation";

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

/**
 * State returned by the createBooking server action.
 */
export type BookingActionState = {
  success: boolean;
  message: string;
  errors?: Record<string, string[]>;
};

/**
 * Create a new booking.
 *
 * Validates input, checks availability, and creates a PENDING booking.
 * Handles race conditions via unique constraint fallback.
 *
 * @param prevState - Previous action state (for useActionState)
 * @param formData - Form data from the booking form
 * @returns Action state with success/error information
 */
export async function createBooking(
  prevState: BookingActionState,
  formData: FormData
): Promise<BookingActionState> {
  // Parse FormData into an object
  const rawData = {
    startTime: formData.get("startTime") as string,
    endTime: formData.get("endTime") as string,
    companyName: formData.get("companyName") as string,
    vatNumber: formData.get("vatNumber") as string,
    firstName: formData.get("firstName") as string,
    lastName: formData.get("lastName") as string,
    email: formData.get("email") as string,
    phone: formData.get("phone") as string,
    acceptsCancellationPolicy:
      formData.get("acceptsCancellationPolicy") === "true",
  };

  // Server-side Zod validation
  const result = bookingFormSchema.safeParse(rawData);
  if (!result.success) {
    return {
      success: false,
      message: "Please fix the errors below",
      errors: result.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const data = result.data;

  // Slot validation (business rules)
  const slotError = validateSlotSelection(data.startTime, data.endTime);
  if (slotError) {
    return { success: false, message: slotError };
  }

  try {
    // Availability check (overlap detection)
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
        message:
          "This time slot is no longer available. Please select another.",
      };
    }

    // Calculate the Brussels calendar day for the date column
    const date = brusselsDayFromUTC(data.startTime);

    // Create the booking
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
      message:
        "Booking submitted successfully! You will receive a confirmation email once approved.",
    };
  } catch (error) {
    // Handle unique constraint violation (P2002) as race condition fallback
    if ((error as { code?: string }).code === "P2002") {
      return {
        success: false,
        message:
          "This time slot was just booked by someone else. Please select another.",
      };
    }
    throw error;
  }
}
