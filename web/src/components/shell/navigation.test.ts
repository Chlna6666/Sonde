import { expect, test } from "vitest";
import { allDestinations, findActiveItem, isDestinationActive, moreDestinations, tabDestinations } from "./navigation";

const explorer = allDestinations.find((item) => item.to === "/explorer");
const applications = allDestinations.find((item) => item.to === "/applications");
const overview = allDestinations.find((item) => item.to === "/");

test("every destination is reachable once, and tabs plus more cover all of them", () => {
  expect(new Set(allDestinations.map((item) => item.to)).size).toBe(allDestinations.length);
  expect([...tabDestinations, ...moreDestinations].map((item) => item.to).sort()).toEqual(
    allDestinations.map((item) => item.to).sort(),
  );
  expect(tabDestinations.map((item) => item.to)).toEqual(["/", "/applications", "/explorer", "/alerts"]);
});

test("a destination is active for itself and for anything nested under it", () => {
  if (!applications || !overview) throw new Error("destinations missing");
  expect(isDestinationActive("/applications", applications)).toBe(true);
  expect(isDestinationActive("/applications/app-1", applications)).toBe(true);
  expect(isDestinationActive("/applications-other", applications)).toBe(false);
  expect(isDestinationActive("/", overview)).toBe(true);
  expect(isDestinationActive("/devices", overview)).toBe(false);
});

test("aliases such as /logs light up the explorer", () => {
  if (!explorer) throw new Error("destinations missing");
  expect(isDestinationActive("/logs", explorer)).toBe(true);
  expect(isDestinationActive("/explorer", explorer)).toBe(true);
  expect(findActiveItem("/logs")?.to).toBe("/explorer");
});

test("unknown paths light nothing up", () => {
  expect(findActiveItem("/p/some-app")).toBeUndefined();
  expect(findActiveItem("/login")).toBeUndefined();
});
