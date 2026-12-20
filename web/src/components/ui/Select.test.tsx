import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { Select } from "./Select";

const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
];

function Harness({ onChange = () => {} }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState("apple");
  return (
    <>
      <Select label="Fruit" value={value} options={fruits} onChange={(next) => { setValue(next); onChange(next); }} />
      <output data-testid="value">{value}</output>
    </>
  );
}

test("the trigger is a named combobox and the list only exists while open", () => {
  render(<Harness />);
  expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Apple");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("opens on click, shows the options, and chooses one", () => {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);

  fireEvent.click(screen.getByRole("combobox", { name: "Fruit" }));
  const list = screen.getByRole("listbox", { name: "Fruit" });
  expect(withinNames(list)).toEqual(["Apple", "Banana", "Cherry"]);
  expect(screen.getByRole("option", { name: "Apple" })).toHaveAttribute("aria-selected", "true");

  fireEvent.click(screen.getByRole("option", { name: "Banana" }));
  expect(onChange).toHaveBeenCalledWith("banana");
  expect(screen.getByTestId("value")).toHaveTextContent("banana");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("Escape closes the list without changing the value and does not reach an enclosing dialog", () => {
  // Radix dialogs listen for Escape on the document's capture phase, like this listener does.
  const dialogEscape = vi.fn();
  document.addEventListener("keydown", dialogEscape, true);
  try {
    render(<Harness />);

    fireEvent.click(screen.getByRole("combobox", { name: "Fruit" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByTestId("value")).toHaveTextContent("apple");
    expect(dialogEscape).not.toHaveBeenCalled();
  } finally {
    document.removeEventListener("keydown", dialogEscape, true);
  }
});

test("arrow keys move the active option and Enter chooses it", () => {
  render(<Harness />);
  const trigger = screen.getByRole("combobox", { name: "Fruit" });

  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(screen.getByRole("option", { name: "Apple" })).toHaveClass("bg-accent");

  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(screen.getByRole("option", { name: "Cherry" })).toHaveClass("bg-accent");

  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(screen.getByTestId("value")).toHaveTextContent("cherry");
});

test("a value outside the options falls back to the placeholder and a disabled control never opens", () => {
  const { rerender } = render(<Select label="Fruit" value="kiwi" onChange={() => {}} options={fruits} placeholder="Pick one" />);
  expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Pick one");

  rerender(<Select label="Fruit" value="kiwi" onChange={() => {}} options={fruits} disabled />);
  fireEvent.click(screen.getByRole("combobox", { name: "Fruit" }));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

function withinNames(list: HTMLElement): string[] {
  return Array.from(list.querySelectorAll('[role="option"]'), (option) => option.textContent ?? "");
}

test("searchable mode filters long lists and selects the matching option", () => {
  const options = [
    { value: "shanghai", label: "Asia/Shanghai · UTC+8" },
    { value: "tokyo", label: "Asia/Tokyo · UTC+9" },
    { value: "utc", label: "UTC" },
  ];
  function SearchHarness() {
    const [value, setValue] = useState("utc");
    return (
      <>
        <Select label="Time zone" value={value} options={options} onChange={setValue} searchable searchPlaceholder="Search zones" emptyLabel="No matches" />
        <output data-testid="zone">{value}</output>
      </>
    );
  }
  render(<SearchHarness />);

  fireEvent.click(screen.getByRole("combobox", { name: "Time zone" }));
  const search = screen.getByRole("textbox", { name: "Search zones" });
  fireEvent.change(search, { target: { value: "tok" } });
  expect(withinNames(screen.getByRole("listbox", { name: "Time zone" }))).toEqual(["Asia/Tokyo · UTC+9"]);
  expect(screen.queryByRole("option", { name: "UTC" })).not.toBeInTheDocument();

  fireEvent.keyDown(search, { key: "Enter" });
  expect(screen.getByTestId("zone")).toHaveTextContent("tokyo");

  fireEvent.click(screen.getByRole("combobox", { name: "Time zone" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Search zones" }), { target: { value: "mars" } });
  expect(screen.getByText("No matches")).toBeInTheDocument();
});
