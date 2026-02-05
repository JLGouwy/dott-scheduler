"use client";

// BookingCalendar component for displaying weekly availability.
// Shows existing bookings and allows slot selection for new bookings.

import { Calendar, dateFnsLocalizer, SlotInfo } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enGB } from "date-fns/locale/en-GB";
import { toBrussels } from "@/lib/tz";
import "react-big-calendar/lib/css/react-big-calendar.css";

// Configure date-fns localizer for react-big-calendar
const locales = { "en-GB": enGB };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

/**
 * Calendar event format matching the server action output.
 */
export interface BookingEvent {
  id: number;
  title: string;
  start: Date;
  end: Date;
  status: "PENDING" | "APPROVED";
}

/**
 * Temporary event for displaying the user's current selection.
 */
interface SelectionEvent {
  id: number;
  title: string;
  start: Date;
  end: Date;
  isSelection: true;
}

type CalendarEvent = BookingEvent | SelectionEvent;

interface Props {
  events: BookingEvent[];
  onSelectSlot: (slotInfo: { start: Date; end: Date }) => void;
  selectedSlot: { start: Date; end: Date } | null;
}

/**
 * Weekly calendar component for booking the meeting room.
 *
 * Features:
 * - Week view with Monday start
 * - Business hours: 9am-8pm
 * - 30-minute time slots
 * - Brussels timezone display
 * - Visual distinction between pending (yellow) and approved (green) bookings
 * - Selection highlighting
 */
export function BookingCalendar({ events, onSelectSlot, selectedSlot }: Props) {
  // Business hours: 9:00 AM - 8:00 PM
  const minTime = new Date();
  minTime.setHours(9, 0, 0, 0);

  const maxTime = new Date();
  maxTime.setHours(20, 0, 0, 0);

  // Convert event times to Brussels timezone for display
  const brusselsEvents: CalendarEvent[] = events.map((event) => ({
    ...event,
    start: toBrussels(event.start),
    end: toBrussels(event.end),
  }));

  // Add selection as a temporary event if present
  if (selectedSlot) {
    brusselsEvents.push({
      id: -1,
      title: "Your Selection",
      start: toBrussels(selectedSlot.start),
      end: toBrussels(selectedSlot.end),
      isSelection: true,
    } as SelectionEvent);
  }

  // Handle slot selection
  const handleSelectSlot = (slotInfo: SlotInfo) => {
    onSelectSlot({ start: slotInfo.start, end: slotInfo.end });
  };

  // Style events based on their status
  const eventPropGetter = (event: CalendarEvent) => {
    if ("isSelection" in event && event.isSelection) {
      return {
        style: {
          backgroundColor: "#3b82f6", // blue-500
          borderColor: "#2563eb", // blue-600
          color: "white",
        },
      };
    }

    if ("status" in event) {
      if (event.status === "PENDING") {
        return {
          style: {
            backgroundColor: "#fbbf24", // amber-400
            borderColor: "#f59e0b", // amber-500
            color: "#78350f", // amber-900
          },
        };
      }
      // APPROVED
      return {
        style: {
          backgroundColor: "#22c55e", // green-500
          borderColor: "#16a34a", // green-600
          color: "white",
        },
      };
    }

    return {};
  };

  return (
    <div className="booking-calendar">
      <Calendar
        localizer={localizer}
        events={brusselsEvents}
        defaultView="week"
        views={["week"]}
        selectable
        onSelectSlot={handleSelectSlot}
        step={30}
        timeslots={2}
        min={minTime}
        max={maxTime}
        style={{ height: 600 }}
        eventPropGetter={eventPropGetter}
        culture="en-GB"
      />
    </div>
  );
}
