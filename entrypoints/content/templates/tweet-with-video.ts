import invariant from "tiny-invariant";

import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingTweetWithVideo = async () => {
  if (!window.location.pathname.includes("/status/")) {
    const existingEl = await capturedElementsItem.getValue();

    try {
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid=tweetPhoto] div[data-testid=videoPlayer] div[data-testid=videoComponent] video",
        existingEl.tweetWithVideoElement ? 6000 : 1000 * 60 * 60,
        (element) => {
          const tweetElement = element.closest('article[data-testid="tweet"]');
          invariant(tweetElement, "Tweet element not found");
          // For us to save it, there only has to be one photo in total
          // Need to check that there isn't 2 photos in the DOM.
          const isQuoteTweet =
            tweetElement.querySelectorAll('div[data-testid="User-Name"]')
              .length > 1;
          const arialLabel = element.closest(
            "div[aria-labelledby]",
          )?.parentElement;
          const tweetPhotos = arialLabel?.querySelectorAll(
            "div[data-testid=tweetPhoto]",
          );
          const hasOnlyOnePhoto = tweetPhotos?.length === 1;
          const hasOnlyOneText =
            arialLabel?.querySelectorAll("div[data-testid=tweetText]")
              .length === 1;
          const hasOnlyOneMediaElement =
            tweetPhotos?.[0]?.parentElement?.parentElement
              ?.childElementCount === 1;
          return (
            hasOnlyOnePhoto &&
            hasOnlyOneText &&
            hasOnlyOneMediaElement &&
            !isQuoteTweet &&
            !element.classList.contains("search-result") &&
            !tweetElement.querySelector(
              'div[data-testid="tweet-text-show-more-link"]',
            )
          );
        },
      );

      const tweetElement = el.closest('article[data-testid="tweet"]');
      invariant(tweetElement, "Tweet element not found");

      el
        .closest('div[data-testid="tweetPhoto"]')
        ?.children[0]?.setAttribute("style", "visibility: visible;");

      await waitForElementInsideParent(
        tweetElement,
        'div[data-testid="videoComponent"] > div:nth-child(2)',
      );

      // Make sure, from the href, that it's only one photo
      const tweetWithVideo =
        tweetElement.parentElement?.parentElement?.outerHTML;
      if (tweetWithVideo) {
        await setElement({
          tweetWithVideoElement: tweetWithVideo,
        });
      }
    } catch (e) {
      if (process.env.NODE_ENV === "development") {
        // console.warn("Failed to save tweetWithVideoElement element:", e);
      }
    }
  }
};
