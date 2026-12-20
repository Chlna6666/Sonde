import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";

test("a dialog is a named window with its description and a close control", () => {
  render(
    <Dialog open onClose={() => {}} title="Delete application?" description="This cannot be undone.">
      <p>Body</p>
    </Dialog>,
  );
  const dialog = screen.getByRole("dialog", { name: "Delete application?" });
  expect(dialog).toHaveTextContent("This cannot be undone.");
  expect(dialog).toHaveTextContent("Body");
  expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
});

test("Escape and the close control report back through onClose", () => {
  const onClose = vi.fn();
  render(
    <Dialog open onClose={onClose} title="Are you sure?">
      Body
    </Dialog>,
  );

  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("a non-dismissible dialog hides the close control and ignores Escape while work is in flight", () => {
  const onClose = vi.fn();
  render(
    <Dialog open onClose={onClose} title="Restoring" dismissible={false}>
      Body
    </Dialog>,
  );
  const dialog = screen.getByRole("dialog", { name: "Restoring" });
  expect(within(dialog).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
});

test("focus lands on the first field and returns to the control that opened the dialog", async () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title="Settings"
          footer={<Button onClick={() => setOpen(false)}>Done</Button>}
        >
          <input aria-label="Name" />
        </Dialog>
      </>
    );
  }
  render(<Harness />);
  const trigger = screen.getByRole("button", { name: "Open" });
  // A real click gives the button focus before the dialog opens.
  trigger.focus();

  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));

  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  // The focus scope hands focus back in a deferred step, after the dialog has left the DOM.
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

test("a dialog without form fields takes focus itself so its title is announced", () => {
  render(
    <Dialog open onClose={() => {}} title="Delete application?">
      <p>This cannot be undone.</p>
    </Dialog>,
  );
  expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "Delete application?" }));
});

test("focus goes to the content column when the control that opened the dialog is gone", async () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    const [gone, setGone] = useState(false);
    return (
      <>
        <main id="main-content" tabIndex={-1}>
          <span>Content</span>
        </main>
        {gone ? null : <Button onClick={() => setOpen(true)}>Open</Button>}
        <Dialog open={open} onClose={() => { setOpen(false); setGone(true); }} title="Deleting">
          <Button onClick={() => { setOpen(false); setGone(true); }}>Confirm</Button>
        </Dialog>
      </>
    );
  }
  render(<Harness />);
  screen.getByRole("button", { name: "Open" }).focus();
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("main")));
});

test("a confirm dialog asks before acting and cancels without acting", () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete 3 records?"
      message="They are removed permanently."
      confirmLabel="Delete"
    />,
  );

  const dialog = screen.getByRole("alertdialog", { name: "Delete 3 records?" });
  expect(dialog).toHaveTextContent("They are removed permanently.");

  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test("the confirm action is destructive by default and plain when asked", () => {
  const { rerender } = render(<ConfirmDialog open onClose={() => {}} onConfirm={() => {}} title="A" />);
  expect(screen.getByRole("button", { name: "Confirm" })).toHaveClass("bg-danger");

  rerender(<ConfirmDialog open tone="primary" onClose={() => {}} onConfirm={() => {}} title="A" />);
  expect(screen.getByRole("button", { name: "Confirm" })).toHaveClass("bg-accent");
});
