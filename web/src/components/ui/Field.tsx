import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface FieldProps {
  label: ReactNode;
  /** One line of help under the control; replaced by `error` when there is one. */
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  /** Exactly one control. It receives id, aria-describedby and aria-invalid. */
  children: ReactNode;
}

/** Label, control, and one line of help or error directly under it. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const generatedId = useId();
  const child = Children.only(children);
  if (!isValidElement(child)) {
    throw new TypeError("Field expects a single control element as its child.");
  }
  const control = child as ReactElement<Record<string, unknown>>;
  const controlId = (control.props.id as string | undefined) ?? generatedId;
  const message = error ?? hint;
  const messageId = message ? `${controlId}-message` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={controlId} className="text-xs font-medium text-secondary">
        {label}
      </label>
      {cloneElement(control, {
        id: controlId,
        "aria-describedby": messageId,
        ...(error ? { "aria-invalid": true } : {}),
      })}
      {message ? (
        <p id={messageId} className={cn("text-xs", error ? "text-danger" : "text-tertiary")}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
