import { defineContentScript } from "wxt/sandbox";

import { capturedElementsItem, themeItem } from "../utils/storage";

export default defineContentScript({
  matches: ["https://twitter.com/*", "https://x.com/*"],
  main() {
    const bodyElement = document.body;

    const bodyObserver = new MutationObserver(() => {
      const capturedBackgroundColor = document.body.style.backgroundColor;
      console.log("inside Captured background color", capturedBackgroundColor);
      const work = async () => {
        const backgroundColor = await themeItem.getValue();
        if (
          backgroundColor !== capturedBackgroundColor &&
          capturedBackgroundColor
        ) {
          await capturedElementsItem.removeValue();
          console.log("inside, setting the theme value");
          await themeItem.setValue(capturedBackgroundColor);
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
