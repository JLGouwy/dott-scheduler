import { z } from "zod";

/**
 * Zod validation schema for the booking form.
 *
 * Validates:
 * - Slot selection (startTime, endTime)
 * - Company details (companyName, vatNumber) - BOOK-05
 * - Contact details (firstName, lastName, email, phone) - BOOK-06
 * - Policy acknowledgment (acceptsCancellationPolicy) - BOOK-08
 */
export const bookingFormSchema = z.object({
  // Slot selection (populated from calendar, passed as hidden fields)
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),

  // Company details (BOOK-05)
  companyName: z.string().min(2, "Company name is required"),
  vatNumber: z
    .string()
    .regex(
      /^BE[01]\d{9}$/,
      "VAT number must be Belgian format (BE0 or BE1 followed by 9 digits)"
    ),

  // Contact details (BOOK-06)
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  phone: z
    .string()
    .min(8, "Phone number must be at least 8 characters")
    .max(20, "Phone number too long"),

  // Policy acknowledgment (BOOK-08)
  acceptsCancellationPolicy: z.literal(true, {
    message: "You must accept the 24-hour cancellation policy",
  }),
});

/**
 * TypeScript type inferred from the booking form schema.
 * Use this for type-safe form handling.
 */
export type BookingFormData = z.infer<typeof bookingFormSchema>;
