"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  bookingFormSchema,
  type BookingFormData,
  type BookingFormInput,
} from "@/lib/schemas/booking";
import {
  calculateBookingPrice,
  formatPrice,
  PRICE_PER_HOUR_EUR,
} from "@/lib/pricing";
import { formatSlot } from "@/lib/tz";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";

/**
 * Props for the BookingForm component.
 */
interface Props {
  /** The selected time slot from the calendar, or null if none selected */
  selectedSlot: { start: Date; end: Date } | null;
  /** Callback to handle form submission */
  onSubmit: (data: BookingFormData) => Promise<void>;
  /** Whether the form is currently submitting */
  isSubmitting: boolean;
  /** Error message from submission attempt, if any */
  submitError: string | null;
  /** Whether submission was successful */
  submitSuccess: boolean;
}

/**
 * Booking form component with client-side Zod validation.
 *
 * Features:
 * - Displays selected time slot and calculated price
 * - Validates company and contact details
 * - Requires acceptance of 24-hour cancellation policy
 * - Shows inline validation errors
 */
export function BookingForm({
  selectedSlot,
  onSubmit,
  isSubmitting,
  submitError,
  submitSuccess,
}: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<BookingFormInput, unknown, BookingFormData>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      startTime: selectedSlot?.start.toISOString() ?? new Date().toISOString(),
      endTime: selectedSlot?.end.toISOString() ?? new Date().toISOString(),
      companyName: "",
      vatNumber: "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      acceptsCancellationPolicy: false as unknown as true,
    },
  });

  // Watch the checkbox value for controlled behavior
  const acceptsCancellationPolicy = watch("acceptsCancellationPolicy");

  // Update form values when selectedSlot changes
  useEffect(() => {
    if (selectedSlot) {
      setValue("startTime", selectedSlot.start.toISOString());
      setValue("endTime", selectedSlot.end.toISOString());
    }
  }, [selectedSlot, setValue]);

  // If no slot selected, prompt user to select one
  if (!selectedSlot) {
    return (
      <div className="rounded-lg border border-muted bg-muted/50 p-6 text-center">
        <p className="text-muted-foreground">
          Please select a time slot on the calendar.
        </p>
      </div>
    );
  }

  // Calculate duration and price
  const durationMs = selectedSlot.end.getTime() - selectedSlot.start.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  const totalPrice = calculateBookingPrice(selectedSlot.start, selectedSlot.end);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6"
      noValidate
    >
      {/* Selected Slot Info */}
      <div className="rounded-lg border bg-muted/30 p-4">
        <h3 className="font-medium mb-2">Selected Time Slot</h3>
        <p className="text-sm text-muted-foreground">
          {formatSlot(selectedSlot.start, selectedSlot.end)}
        </p>
        <p className="text-sm mt-2">
          <span className="text-muted-foreground">Price: </span>
          <span className="font-medium">
            {durationHours} hour(s) x EUR {PRICE_PER_HOUR_EUR} ={" "}
            {formatPrice(totalPrice)}
          </span>
        </p>

        {/* Hidden inputs for slot times */}
        <input
          type="hidden"
          {...register("startTime")}
          value={selectedSlot.start.toISOString()}
        />
        <input
          type="hidden"
          {...register("endTime")}
          value={selectedSlot.end.toISOString()}
        />
      </div>

      {/* Company Details Section */}
      <div className="space-y-4">
        <h3 className="font-medium">Company Details</h3>

        <Field data-invalid={!!errors.companyName}>
          <FieldLabel htmlFor="companyName">Company Name</FieldLabel>
          <Input
            id="companyName"
            type="text"
            {...register("companyName")}
            aria-invalid={!!errors.companyName}
            autoComplete="organization"
          />
          <FieldError errors={errors.companyName ? [errors.companyName] : []} />
        </Field>

        <Field data-invalid={!!errors.vatNumber}>
          <FieldLabel htmlFor="vatNumber">VAT Number</FieldLabel>
          <Input
            id="vatNumber"
            type="text"
            placeholder="BE0123456789"
            {...register("vatNumber")}
            aria-invalid={!!errors.vatNumber}
          />
          <FieldError errors={errors.vatNumber ? [errors.vatNumber] : []} />
        </Field>
      </div>

      {/* Contact Details Section */}
      <div className="space-y-4">
        <h3 className="font-medium">Contact Details</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.firstName}>
            <FieldLabel htmlFor="firstName">First Name</FieldLabel>
            <Input
              id="firstName"
              type="text"
              {...register("firstName")}
              aria-invalid={!!errors.firstName}
              autoComplete="given-name"
            />
            <FieldError errors={errors.firstName ? [errors.firstName] : []} />
          </Field>

          <Field data-invalid={!!errors.lastName}>
            <FieldLabel htmlFor="lastName">Last Name</FieldLabel>
            <Input
              id="lastName"
              type="text"
              {...register("lastName")}
              aria-invalid={!!errors.lastName}
              autoComplete="family-name"
            />
            <FieldError errors={errors.lastName ? [errors.lastName] : []} />
          </Field>
        </div>

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            {...register("email")}
            aria-invalid={!!errors.email}
            autoComplete="email"
          />
          <FieldError errors={errors.email ? [errors.email] : []} />
        </Field>

        <Field data-invalid={!!errors.phone}>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input
            id="phone"
            type="tel"
            {...register("phone")}
            aria-invalid={!!errors.phone}
            autoComplete="tel"
          />
          <FieldError errors={errors.phone ? [errors.phone] : []} />
        </Field>
      </div>

      {/* Cancellation Policy */}
      <Field data-invalid={!!errors.acceptsCancellationPolicy}>
        <div className="flex items-start gap-3">
          <Checkbox
            id="acceptsCancellationPolicy"
            checked={acceptsCancellationPolicy === true}
            onCheckedChange={(checked) => {
              setValue(
                "acceptsCancellationPolicy",
                checked === true ? true : (false as unknown as true)
              );
            }}
            aria-invalid={!!errors.acceptsCancellationPolicy}
          />
          <Label
            htmlFor="acceptsCancellationPolicy"
            className="text-sm leading-relaxed cursor-pointer"
          >
            I accept the 24-hour cancellation policy. Cancellations made less
            than 24 hours before the booking will be charged in full.
          </Label>
        </div>
        <FieldError
          errors={
            errors.acceptsCancellationPolicy
              ? [errors.acceptsCancellationPolicy]
              : []
          }
        />
      </Field>

      {/* Submit Error */}
      {submitError && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{submitError}</p>
        </div>
      )}

      {/* Submit Success */}
      {submitSuccess && (
        <div className="rounded-lg border border-green-500/50 bg-green-500/10 p-4">
          <p className="text-sm text-green-700 dark:text-green-400">
            Booking submitted successfully! You will receive a confirmation
            email shortly.
          </p>
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        className="w-full"
        disabled={isSubmitting || submitSuccess}
      >
        {isSubmitting ? "Submitting..." : "Book Now"}
      </Button>
    </form>
  );
}
