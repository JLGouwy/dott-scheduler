import * as React from "react";
import { cn } from "@/lib/utils";

interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  "data-invalid"?: boolean;
}

const Field = React.forwardRef<HTMLDivElement, FieldProps>(
  ({ className, "data-invalid": invalid, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("space-y-2", invalid && "text-destructive", className)}
      {...props}
    />
  )
);
Field.displayName = "Field";

const FieldLabel = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn("text-sm font-medium leading-none", className)}
    {...props}
  />
));
FieldLabel.displayName = "FieldLabel";

interface FieldErrorProps {
  errors: Array<{ message?: string }>;
}

const FieldError = ({ errors }: FieldErrorProps) => {
  if (!errors.length) return null;
  return <p className="text-sm text-destructive">{errors[0]?.message}</p>;
};

export { Field, FieldLabel, FieldError };
