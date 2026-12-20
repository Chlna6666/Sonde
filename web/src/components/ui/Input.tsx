import { useState, type ComponentPropsWithRef, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { IconButton } from "./IconButton";

export interface InputProps extends Omit<ComponentPropsWithRef<"input">, "size"> {
  size?: "sm" | "md" | "lg";
  /** Leading glyph inside the field (search, mail). */
  leading?: ReactNode;
  /** Trailing control inside the field (reveal password, generate). */
  trailing?: ReactNode;
  invalid?: boolean;
}

const inputSizes = {
  sm: "h-8 text-sm",
  md: "h-9 text-sm",
  lg: "pointer-coarse:h-12 h-11 text-base",
} as const;

/** Filled text field. The wrapper owns the surface and the focus ring so icons sit inside it. */
export function Input({ className, size = "md", leading, trailing, invalid, type = "text", ...props }: InputProps) {
  return (
    <div
      className={cn(
        "relative flex w-full items-center rounded-md bg-fill transition-[background-color,box-shadow] duration-150 ease-out",
        "hover:bg-fill-hover focus-within:ring-[3px] focus-within:ring-accent/30",
        "has-[input:disabled]:opacity-45 has-[input[aria-invalid=true]]:ring-[3px] has-[input[aria-invalid=true]]:ring-danger/25",
        leading && "pl-9",
        trailing && "pr-1",
        inputSizes[size],
        className,
      )}
    >
      {leading ? (
        <span aria-hidden className="absolute left-0 flex w-9 justify-center text-tertiary [&_svg]:size-4">
          {leading}
        </span>
      ) : null}
      <input
        type={type}
        aria-invalid={invalid || undefined}
        className="h-full w-full min-w-0 bg-transparent px-3 text-label outline-none placeholder:text-tertiary"
        {...props}
      />
      {trailing ? <span className="flex shrink-0 items-center">{trailing}</span> : null}
    </div>
  );
}

export interface PasswordInputProps extends Omit<InputProps, "type" | "trailing"> {
  showToggle?: boolean;
}

/** Password field with a reveal control that stays out of the tab order. */
export function PasswordInput({ showToggle = true, size = "md", ...props }: PasswordInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <Input
      size={size}
      type={visible ? "text" : "password"}
      trailing={
        showToggle ? (
          <IconButton
            size={size === "lg" ? "lg" : "md"}
            tabIndex={-1}
            label={visible ? t("common.hidePassword") : t("common.showPassword")}
            icon={visible ? <EyeOff /> : <Eye />}
            onClick={() => setVisible((value) => !value)}
          />
        ) : undefined
      }
      {...props}
    />
  );
}
