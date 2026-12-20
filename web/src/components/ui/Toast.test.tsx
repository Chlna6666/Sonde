import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useToast, ToastProvider } from "./Toast";

function Trigger({ message, tone }: { message: string; tone?: "success" | "error" | "info" }) {
  const toast = useToast();
  return <button type="button" onClick={() => (tone === "error" ? toast.error(message) : toast.success(message))}>Notify</button>;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test("a toast appears above the content and dismisses itself after a few seconds", async () => {
  render(
    <ToastProvider>
      <Trigger message="Saved" />
    </ToastProvider>,
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  await act(async () => {
    screen.getByRole("button", { name: "Notify" }).click();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Saved");

  await act(async () => {
    vi.advanceTimersByTime(3500);
  });
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("a newer toast replaces the current one and its own timer is the one that dismisses it", async () => {
  render(
    <ToastProvider>
      <Trigger message="First" />
    </ToastProvider>,
  );
  const notify = screen.getByRole("button", { name: "Notify" });

  await act(async () => {
    notify.click();
  });
  await act(async () => {
    vi.advanceTimersByTime(3000);
  });
  await act(async () => {
    notify.click();
  });
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(screen.getByRole("status")).toHaveTextContent("First");

  // The first toast's timer would end here; it must not clear the second toast.
  await act(async () => {
    vi.advanceTimersByTime(500);
  });
  expect(screen.getByRole("status")).toBeInTheDocument();

  await act(async () => {
    vi.advanceTimersByTime(3000);
  });
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("failures are announced as alerts", async () => {
  render(
    <ToastProvider>
      <Trigger message="Could not save" tone="error" />
    </ToastProvider>,
  );
  await act(async () => {
    screen.getByRole("button", { name: "Notify" }).click();
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Could not save");
});
