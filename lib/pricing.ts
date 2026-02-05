// lib/pricing.ts
// Pricing utilities for meeting room bookings.
// Simple hourly rate calculation. VAT handling is deferred to Phase 4 (invoicing).

/**
 * Hourly rate for the meeting room in EUR.
 * This is the base price excluding VAT.
 */
export const PRICE_PER_HOUR_EUR = 10;

/**
 * Calculate the total booking price based on duration.
 * Returns the price in EUR (excluding VAT).
 *
 * @param startTime - Booking start time
 * @param endTime - Booking end time
 * @returns Price in EUR based on duration
 */
export function calculateBookingPrice(startTime: Date, endTime: Date): number {
  const durationMs = endTime.getTime() - startTime.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  return durationHours * PRICE_PER_HOUR_EUR;
}

/**
 * Format a price for display with currency and VAT disclaimer.
 *
 * @param amount - Amount in EUR
 * @returns Formatted string like "EUR 15 excl. VAT"
 */
export function formatPrice(amount: number): string {
  // Round to 2 decimal places for display
  const rounded = Math.round(amount * 100) / 100;
  // Format with no decimals if whole number, 2 decimals otherwise
  const formatted = Number.isInteger(rounded)
    ? rounded.toString()
    : rounded.toFixed(2);
  return `EUR ${formatted} excl. VAT`;
}
