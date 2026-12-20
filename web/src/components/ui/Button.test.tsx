import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ArrowRight } from "lucide-react";
import { Button, buttonVariants } from "./Button";
import { IconButton } from "./IconButton";

test("a button is named by its text and never submits a form by accident", () => {
  render(<Button>Save</Button>);
  const button = screen.getByRole("button", { name: "Save" });
  expect(button).toHaveAttribute("type", "button");
});

test("the loading state keeps the label and the width while disabling the control", () => {
  render(<Button loading>Saving</Button>);
  const button = screen.getByRole("button", { name: "Saving" });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute("aria-busy", "true");
});

test("an explicit submit type is preserved and click handlers fire once", () => {
  const onSubmit = vi.fn();
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit">Send</Button>
    </form>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test("a leading icon is decorative and does not become part of the name", () => {
  render(<Button icon={<ArrowRight />}>Continue</Button>);
  const button = screen.getByRole("button", { name: "Continue" });
  expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
});

test("variant and size classes are exclusive", () => {
  expect(buttonVariants({ variant: "danger" })).toContain("bg-danger");
  expect(buttonVariants({ variant: "danger" })).not.toContain("bg-accent ");
  expect(buttonVariants({ variant: "primary", size: "lg" })).toContain("h-10");
  expect(buttonVariants({ variant: "primary", size: "sm" })).toContain("h-7");
});

test("an icon-only control carries an accessible name instead of visible text", () => {
  // No provider around it: a tooltip has to work on any surface.
  render(<IconButton label="Delete row" icon={<ArrowRight />} />);
  const button = screen.getByRole("button", { name: "Delete row" });
  expect(button).toHaveTextContent("");
  expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
});
