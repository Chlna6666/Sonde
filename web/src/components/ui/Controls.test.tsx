import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { CopyButton } from "./CopyButton";
import { Field } from "./Field";
import { Input, PasswordInput } from "./Input";
import { SegmentedControl } from "./SegmentedControl";
import { StatTile } from "./StatTile";
import { Switch } from "./Switch";

const ranges = [
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
];

test("a segmented control is a radio group where only the selected segment is tabbable", () => {
  const onChange = vi.fn();
  render(<SegmentedControl label="Range" value="30" onChange={onChange} options={ranges} />);

  const group = screen.getByRole("radiogroup", { name: "Range" });
  const selected = segment(group, "30D");
  expect(selected).toHaveAttribute("aria-checked", "true");
  expect(selected).toHaveAttribute("tabindex", "0");
  expect(segment(group, "7D")).toHaveAttribute("tabindex", "-1");

  fireEvent.click(segment(group, "90D"));
  expect(onChange).toHaveBeenCalledWith("90");
});

test("arrow keys move the selection and the focus together, wrapping at both ends", () => {
  function Harness() {
    const [value, setValue] = useState("30");
    return <SegmentedControl label="Range" value={value} onChange={setValue} options={ranges} />;
  }
  render(<Harness />);
  const group = screen.getByRole("radiogroup", { name: "Range" });

  fireEvent.keyDown(segment(group, "30D"), { key: "ArrowRight" });
  expect(segment(group, "90D")).toHaveFocus();
  expect(segment(group, "90D")).toHaveAttribute("aria-checked", "true");

  fireEvent.keyDown(segment(group, "90D"), { key: "ArrowRight" });
  expect(segment(group, "7D")).toHaveAttribute("aria-checked", "true");

  fireEvent.keyDown(segment(group, "7D"), { key: "ArrowLeft" });
  expect(segment(group, "90D")).toHaveFocus();
});

test("icon-only segments keep their names for assistive technology", () => {
  render(
    <SegmentedControl
      label="View"
      value="ring"
      onChange={() => {}}
      iconOnly
      options={[
        { value: "ring", label: "Ring chart", icon: <svg /> },
        { value: "bars", label: "Bars", icon: <svg /> },
      ]}
    />,
  );
  expect(screen.getByRole("radio", { name: "Ring chart" })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByRole("radio", { name: "Bars" })).toBeInTheDocument();
});

test("a field labels its control and turns a hint into an error announcement", () => {
  const { rerender } = render(
    <Field label="Email" hint="We never share it.">
      <Input defaultValue="" />
    </Field>,
  );
  const input = screen.getByLabelText("Email");
  expect(input).toHaveAccessibleDescription("We never share it.");
  expect(input).not.toHaveAttribute("aria-invalid");

  rerender(
    <Field label="Email" error="Enter an email address.">
      <Input defaultValue="" />
    </Field>,
  );
  expect(input).toHaveAccessibleDescription("Enter an email address.");
  expect(input).toHaveAttribute("aria-invalid", "true");
});

test("a password field reveals its value on request", () => {
  render(<PasswordInput defaultValue="hunter2-hunter2" showToggle />);
  const field = screen.getByDisplayValue("hunter2-hunter2");
  expect(field).toHaveAttribute("type", "password");

  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(field).toHaveAttribute("type", "text");
  expect(screen.getByRole("button", { name: "Hide password" })).toBeInTheDocument();
});

test("a switch announces its state and reports changes", () => {
  const onCheckedChange = vi.fn();
  render(<Switch label="Public page" checked={false} onCheckedChange={onCheckedChange} />);
  const control = screen.getByRole("switch", { name: "Public page" });
  expect(control).toHaveAttribute("aria-checked", "false");

  fireEvent.click(control);
  expect(onCheckedChange).toHaveBeenCalledWith(true);
});

test("a stat tile shows one number and a signed trend against the previous period", () => {
  const { container, rerender } = render(<StatTile label="Events" value={1200} trend={12.5} />);
  const tile = container.firstElementChild as HTMLElement;
  expect(tile).toHaveTextContent("1200");
  expect(tile).toHaveTextContent("+12.5%");

  rerender(<StatTile label="Events" value={1200} trend={-3} />);
  expect(tile).toHaveTextContent("-3%");
});

test("the copy control copies its value and confirms", async () => {
  // The Async Clipboard API only exists in a secure context, which jsdom does not claim to be.
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

  render(<CopyButton value="sk-live-123" />);
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith("sk-live-123");
});

/** The segment button showing `name`. */
function segment(group: HTMLElement, name: string): HTMLElement {
  const match = Array.from(group.querySelectorAll('[role="radio"]')).find((radio) => radio.textContent?.trim() === name);
  if (!match) throw new Error(`no segment named ${name}`);
  return match as HTMLElement;
}
