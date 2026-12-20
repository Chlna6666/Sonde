import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import { Tabs } from "./Tabs";

const options = [
  { value: "overview", label: "Overview" },
  { value: "keys", label: "Keys", badge: 2 },
] as const;

function Harness() {
  const [value, setValue] = useState<string>("overview");
  return (
    <>
      <Tabs label="Sections" value={value} onChange={setValue} options={options} />
      <output data-testid="tab">{value}</output>
    </>
  );
}

test("tabs expose selection state and support clicking and arrow keys", () => {
  render(<Harness />);
  const overview = screen.getByRole("tab", { name: "Overview" });
  const keys = screen.getByRole("tab", { name: /Keys/ });
  expect(overview).toHaveAttribute("aria-selected", "true");
  expect(keys).toHaveAttribute("aria-selected", "false");

  fireEvent.click(keys);
  expect(keys).toHaveAttribute("aria-selected", "true");
  expect(screen.getByTestId("tab")).toHaveTextContent("keys");

  fireEvent.keyDown(screen.getByRole("tablist", { name: "Sections" }), { key: "ArrowLeft" });
  expect(screen.getByTestId("tab")).toHaveTextContent("overview");
});
