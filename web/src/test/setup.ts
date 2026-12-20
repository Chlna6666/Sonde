import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import i18n, { initI18n } from "../i18n";

// jsdom implements neither; the theme code listens for scheme changes through matchMedia.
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

// Components read their labels through i18next; English is loaded once so assertions are stable.
await initI18n();
await i18n.changeLanguage("en");

afterEach(() => {
  cleanup();
});
