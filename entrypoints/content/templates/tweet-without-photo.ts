import invariant from "tiny-invariant";

import { waitForElementInsideParent } from "../../../utils";
import { setElement } from "../../../utils/storage";

export const startCapturingTweetWithoutPhoto = async () => {
  if (!window.location.pathname.includes("/status/")) {
    try {
      const el = (await waitForElementInsideParent(
        document.body,
        'article[data-testid="tweet"]',
        6000,
        (element) => {
          const condition =
            element.querySelectorAll('div[data-testid="Tweet-User-Avatar"]')
              .length === 1 &&
            !element.querySelector('div[data-testid="tweetPhoto"]') &&
            // !element.querySelector("video") &&
            !element.querySelector("div[aria-labelledby][id]") &&
            !element.classList.contains("search-result") &&
            Boolean(element.querySelector('div[data-testid="tweetText"]')) &&
            !element.querySelector(
              'div[data-testid="tweet-text-show-more-link"]',
            );
          return condition;
        },
      )) as HTMLDivElement;

      const element = el.parentElement?.parentElement?.cloneNode(
        true,
      ) as HTMLDivElement;
      invariant(element, "Element not found");
      await setElement({
        tweetWithoutPhotoElement: element.outerHTML,
      });
    } catch (e) {
      //console.log("Didn't find tweetWithoutPhotoElement element in the DOM");
    }
  }
};
