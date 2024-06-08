import { defineContentScript } from "wxt/sandbox";

import { themeItem } from "../utils/storage";
import type { Theme } from "./content/components/theme-provider";

export default defineContentScript({
  matches: ["https://x.com/*"],
  main() {
    const bodyElement = document.body;

    const bodyObserver = new MutationObserver(() => {
      const capturedBackgroundColor = document.body.style.backgroundColor;
      const work = async () => {
        const backgroundColor = await themeItem.getValue();
        if (
          backgroundColor !== capturedBackgroundColor &&
          capturedBackgroundColor
        ) {
          await themeItem.setValue(capturedBackgroundColor as Theme);
        }
      };

      void work();
    });

    // Start observing
    bodyObserver.observe(bodyElement, {
      attributes: true,
      attributeFilter: ["style"],
    });
  },
});
