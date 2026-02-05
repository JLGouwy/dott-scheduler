// Main booking page (Server Component)
// Fetches initial calendar data and renders the client-side booking interface.

import { BookingPageClient } from "./booking-page-client";
import { getWeekBookings } from "@/app/actions/bookings";

export default async function Home() {
  // Fetch initial events for the current week
  const initialEvents = await getWeekBookings(new Date());

  return <BookingPageClient initialEvents={initialEvents} />;
}
