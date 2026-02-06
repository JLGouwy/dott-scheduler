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
import {
  sendEmail,
  getAdminEmail,
  formatDateForEmail,
  formatTimeForEmail,
} from "@/lib/email";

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
    const booking = await prisma.booking.create({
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

    // Send notification email to admin (non-blocking)
    const adminEmail = getAdminEmail();
    if (adminEmail) {
      const formattedDate = formatDateForEmail(data.startTime);
      const formattedStartTime = formatTimeForEmail(data.startTime);
      const formattedEndTime = formatTimeForEmail(data.endTime);

      // Fire and forget - don't await to avoid blocking the response
      sendEmail({
        to: adminEmail,
        subject: `[Nouvelle réservation] ${data.companyName} - ${formattedDate}`,
        text: `Nouvelle demande de réservation

Détails de la réservation:
- ID: ${booking.id}
- Date: ${formattedDate}
- Horaire: ${formattedStartTime} - ${formattedEndTime}

Informations client:
- Entreprise: ${data.companyName}
- Numéro TVA: ${data.vatNumber}
- Contact: ${data.firstName} ${data.lastName}
- Email: ${data.email}
- Téléphone: ${data.phone}

Statut: EN ATTENTE D'APPROBATION

Connectez-vous au backoffice pour approuver ou refuser cette réservation.`,
        html: `
          <h2>Nouvelle demande de réservation</h2>
          
          <h3>Détails de la réservation</h3>
          <ul>
            <li><strong>ID:</strong> ${booking.id}</li>
            <li><strong>Date:</strong> ${formattedDate}</li>
            <li><strong>Horaire:</strong> ${formattedStartTime} - ${formattedEndTime}</li>
          </ul>
          
          <h3>Informations client</h3>
          <ul>
            <li><strong>Entreprise:</strong> ${data.companyName}</li>
            <li><strong>Numéro TVA:</strong> ${data.vatNumber}</li>
            <li><strong>Contact:</strong> ${data.firstName} ${data.lastName}</li>
            <li><strong>Email:</strong> <a href="mailto:${data.email}">${data.email}</a></li>
            <li><strong>Téléphone:</strong> ${data.phone}</li>
          </ul>
          
          <p><strong>Statut:</strong> <span style="color: orange;">EN ATTENTE D'APPROBATION</span></p>
          
          <p>Connectez-vous au backoffice pour approuver ou refuser cette réservation.</p>
        `,
      });
    }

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
