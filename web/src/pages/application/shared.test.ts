import { expect, test } from "vitest";
import { SLUG_PATTERN, slugify } from "./shared";

test("slugify turns a display name into a URL-safe slug", () => {
  expect(slugify("Flight Deck")).toBe("flight-deck");
  expect(slugify("  Hello, World! 2  ")).toBe("hello-world-2");
  expect(slugify("sonde_sdk")).toBe("sonde-sdk");
  expect(slugify("---")).toBe("");
});

test("slugs produced for the public page always satisfy the pattern the forms enforce", () => {
  const pattern = new RegExp(`^(?:${SLUG_PATTERN})$`);
  for (const name of ["Flight Deck", "A", "app-2026", "___x___"]) {
    const slug = slugify(name);
    if (slug) expect(pattern.test(slug)).toBe(true);
  }
  expect(pattern.test("Flight Deck")).toBe(false);
  expect(pattern.test("a--b")).toBe(false);
  expect(pattern.test("a_b")).toBe(false);
});
