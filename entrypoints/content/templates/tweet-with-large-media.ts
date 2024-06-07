import invariant from "tiny-invariant";

import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingTweetWithLargeMedia = async () => {
  if (!window.location.pathname.includes("/status/")) {
    const existingEl = await capturedElementsItem.getValue();

    try {
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid='card.layoutLarge.media']",
        existingEl.tweetWithLargeMediaElement ? 6000 : 1000 * 60 * 60,
      );

      const tweetElement = el.closest('article[data-testid="tweet"]');
      invariant(tweetElement, "Tweet element not found");

      // Make sure, from the href, that it's only one photo
      const tweetWithLargeMedia =
        tweetElement.parentElement?.parentElement?.outerHTML;
      if (tweetWithLargeMedia) {
        await setElement({
          tweetWithLargeMediaElement: tweetWithLargeMedia,
        });
      }
    } catch (e) {
      if (process.env.NODE_ENV === "development") {
        // console.warn("Failed to save tweetWithLargeMediaElement element:", e);
      }
    }
  }
};
