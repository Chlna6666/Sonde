import { expect, test } from "vitest";
import { cn } from "./utils";

test("a custom font size survives next to a text colour", () => {
  // Regression: `text-caption` used to be read as a colour and dropped in favour of `text-secondary`.
  expect(cn("text-caption text-secondary", "flex")).toBe("text-caption text-secondary flex");
  expect(cn("text-secondary", "text-caption", "text-danger")).toBe("text-caption text-danger");
  expect(cn("text-caption", "text-xs")).toBe("text-xs");
});

test("later classes of the same kind replace earlier ones", () => {
  expect(cn("px-4 py-2", "px-6")).toBe("py-2 px-6");
  expect(cn("shadow-thumb", "shadow-popover")).toBe("shadow-popover");
  expect(cn("hidden", "md:table-cell")).toBe("hidden md:table-cell");
  expect(cn("w-full", "sm:w-auto", "sm:self-start")).toBe("w-full sm:w-auto sm:self-start");
  expect(cn(undefined, false, "a", "b")).toBe("a b");
});
