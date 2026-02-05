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
  // Use string().transform() to convert ISO strings to Date objects
  startTime: z.string().transform((val) => new Date(val)),
  endTime: z.string().transform((val) => new Date(val)),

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
 * TypeScript type for form input values (before transformation).
 * Use this for React Hook Form's defaultValues and register.
 */
export type BookingFormInput = z.input<typeof bookingFormSchema>;

/**
 * TypeScript type for validated/transformed data (after transformation).
 * Use this for the onSubmit handler and server actions.
 */
export type BookingFormData = z.infer<typeof bookingFormSchema>;
