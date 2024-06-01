import invariant from "tiny-invariant";

import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingTweetWithVideo = async () => {
  if (!window.location.pathname.includes("/status/")) {
    try {
      console.log("startCapturingTweetWithVideo");
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid=tweetPhoto] div[data-testid=videoPlayer] div[data-testid=videoComponent] > div:nth-child(2) video",
        6000,
        (element) => {
          console.log("elementsss", element);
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
          const hasOnlyOnePhoto =
            arialLabel?.querySelectorAll("div[data-testid=tweetPhoto]")
              .length === 1;
          const hasOnlyOneText =
            arialLabel?.querySelectorAll("div[data-testid=tweetText]")
              .length === 1;
          return (
            hasOnlyOnePhoto &&
            hasOnlyOneText &&
            !isQuoteTweet &&
            !element.classList.contains("search-result") &&
            !tweetElement.querySelector(
              'div[data-testid="tweet-text-show-more-link"]',
            )
          );
        },
      );

      // Make sure, from the href, that it's only one photo
      const element = el?.closest('article[data-testid="tweet"]');
      const tweetWithVideo = element?.parentElement?.parentElement?.outerHTML;
      if (tweetWithVideo) {
        console.log("Found tweetWithVideoElement element in the DOM");
        await setElement({
          tweetWithVideoElement: tweetWithVideo,
        });
        console.log("Just set it! :)");
        console.log(await capturedElementsItem.getValue());
      }
    } catch (e) {
      //console.log("Didn't find tweetWithPhotoElement element in the DOM", e);
    }
  }
};
