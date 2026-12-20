import type { ComponentPropsWithRef, ReactNode } from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { cn } from "../../lib/utils";

export interface MenuProps {
  /** The control that opens the menu. */
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  className?: string;
}

/** Pop-up menu anchored to its trigger. Highlight follows the accent; Escape and outside press close it. */
export function Menu({ trigger, children, align = "end", side = "bottom", sideOffset = 6, className }: MenuProps) {
  return (
    <MenuPrimitive.Root>
      <MenuPrimitive.Trigger asChild>{trigger}</MenuPrimitive.Trigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Content
          align={align}
          side={side}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(
            "z-[80] min-w-44 origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-lg bg-elevated p-1 shadow-popover",
            "animate-popover-in data-[state=closed]:animate-popover-out",
            className,
          )}
        >
          {children}
        </MenuPrimitive.Content>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  );
}

export interface MenuItemProps extends ComponentPropsWithRef<typeof MenuPrimitive.Item> {
  /** Trailing slot: shortcut hint or secondary text. */
  trailing?: ReactNode;
  /** "danger" is for destructive commands only. */
  tone?: "default" | "danger";
}

export function MenuItem({ className, trailing, tone = "default", children, ...props }: MenuItemProps) {
  return (
    <MenuPrimitive.Item
      className={cn(
        "relative flex h-8 cursor-default select-none items-center gap-2 rounded-sm pl-2 pr-3 text-sm outline-none",
        tone === "danger" ? "text-danger" : "text-label",
        "data-[highlighted]:bg-accent data-[highlighted]:text-on-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {children}
      {trailing ? <span className="ml-auto pl-4 text-xs opacity-70">{trailing}</span> : null}
    </MenuPrimitive.Item>
  );
}

export function MenuLabel({ className, ...props }: ComponentPropsWithRef<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("px-2 pt-2 pb-1 text-caption text-tertiary select-none", className)} {...props} />;
}

export function MenuSeparator({ className, ...props }: ComponentPropsWithRef<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator className={cn("-mx-1 my-1 h-px bg-separator", className)} {...props} />;
}

export const MenuGroup = MenuPrimitive.Group;

export const MenuRadioGroup = MenuPrimitive.RadioGroup;

export interface MenuRadioItemProps extends ComponentPropsWithRef<typeof MenuPrimitive.RadioItem> {
  value: string;
}

export function MenuRadioItem({ className, children, ...props }: MenuRadioItemProps) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        "relative flex h-8 cursor-default select-none items-center rounded-sm pl-8 pr-3 text-sm text-label outline-none",
        "data-[highlighted]:bg-accent data-[highlighted]:text-on-accent data-[state=checked]:font-medium",
        className,
      )}
      {...props}
    >
      <MenuPrimitive.ItemIndicator className="absolute left-2 inline-flex">
        <Check className="size-4" aria-hidden />
      </MenuPrimitive.ItemIndicator>
      {children}
    </MenuPrimitive.RadioItem>
  );
}
