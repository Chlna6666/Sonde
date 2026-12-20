import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import i18n, { initI18n } from "../i18n";

// jsdom implements neither media queries nor ResizeObserver; theme code and Recharts need them.
if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

if (!("ResizeObserver" in window)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(window, "ResizeObserver", { writable: true, value: ResizeObserverStub });
  Object.defineProperty(globalThis, "ResizeObserver", { writable: true, value: ResizeObserverStub });
}

// Components read their labels through i18next; English is loaded once so assertions are stable.
await initI18n();
await i18n.changeLanguage("en");

afterEach(() => {
  cleanup();
});
