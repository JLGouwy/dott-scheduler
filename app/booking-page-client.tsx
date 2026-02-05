"use client";

// Client component wrapper for the booking page.
// Handles slot selection state, form submission, and calendar refresh.

import { useState, useTransition, useActionState, useCallback } from "react";
import { BookingCalendar, type BookingEvent } from "@/app/components/booking-calendar";
import { BookingForm } from "@/app/components/booking-form";
import {
  createBooking,
  getWeekBookings,
  type BookingActionState,
} from "@/app/actions/bookings";
import { validateSlotSelection } from "@/lib/validation";
import { PRICE_PER_HOUR_EUR } from "@/lib/pricing";
import type { BookingFormData } from "@/lib/schemas/booking";

interface Props {
  initialEvents: BookingEvent[];
}

const initialActionState: BookingActionState = {
  success: false,
  message: "",
};

/**
 * Client-side wrapper for the booking page.
 *
 * Manages:
 * - Selected slot state
 * - Form submission with useActionState
 * - Calendar event refresh after booking
 * - Slot validation feedback
 */
export function BookingPageClient({ initialEvents }: Props) {
  // Slot selection state
  const [selectedSlot, setSelectedSlot] = useState<{
    start: Date;
    end: Date;
  } | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);

  // Calendar events state (updated after successful booking)
  const [events, setEvents] = useState<BookingEvent[]>(initialEvents);
  const [isPending, startTransition] = useTransition();

  // Form submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Handle slot selection from calendar
  const handleSelectSlot = useCallback(
    (slot: { start: Date; end: Date }) => {
      // Validate the slot immediately
      const error = validateSlotSelection(slot.start, slot.end);

      if (error) {
        setSlotError(error);
        setSelectedSlot(null);
      } else {
        setSlotError(null);
        setSelectedSlot(slot);
        // Clear previous submission state when selecting new slot
        setSubmitError(null);
        setSubmitSuccess(false);
      }
    },
    []
  );

  // Refresh calendar events
  const refreshEvents = useCallback(() => {
    startTransition(async () => {
      const newEvents = await getWeekBookings(new Date());
      setEvents(newEvents);
    });
  }, []);

  // Handle form submission
  const handleSubmit = useCallback(
    async (data: BookingFormData) => {
      setIsSubmitting(true);
      setSubmitError(null);

      // Create FormData from the typed data
      const formData = new FormData();
      formData.set("startTime", data.startTime.toISOString());
      formData.set("endTime", data.endTime.toISOString());
      formData.set("companyName", data.companyName);
      formData.set("vatNumber", data.vatNumber);
      formData.set("firstName", data.firstName);
      formData.set("lastName", data.lastName);
      formData.set("email", data.email);
      formData.set("phone", data.phone);
      formData.set(
        "acceptsCancellationPolicy",
        data.acceptsCancellationPolicy ? "true" : "false"
      );

      try {
        const result = await createBooking(initialActionState, formData);

        if (result.success) {
          setSubmitSuccess(true);
          setSelectedSlot(null);
          refreshEvents();
        } else {
          setSubmitError(result.message);
        }
      } catch {
        setSubmitError("An unexpected error occurred. Please try again.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [refreshEvents]
  );

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Book the Meeting Room
        </h1>
        <p className="mt-2 text-muted-foreground">
          Price: EUR {PRICE_PER_HOUR_EUR} per hour (excl. VAT)
        </p>
      </div>

      {/* Slot validation error banner */}
      {slotError && (
        <div className="mb-6 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{slotError}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Calendar (2/3 width on large screens) */}
        <div className="lg:col-span-2">
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-4 text-lg font-semibold">Select a Time Slot</h2>
            <BookingCalendar
              events={events}
              onSelectSlot={handleSelectSlot}
              selectedSlot={selectedSlot}
            />
            {isPending && (
              <p className="mt-2 text-sm text-muted-foreground">
                Refreshing calendar...
              </p>
            )}
          </div>
        </div>

        {/* Booking Form (1/3 width on large screens) */}
        <div>
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-4 text-lg font-semibold">Booking Details</h2>
            <BookingForm
              selectedSlot={selectedSlot}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              submitError={submitError}
              submitSuccess={submitSuccess}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
