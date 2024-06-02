import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingTweetWithPhoto = async () => {
  if (!window.location.pathname.includes("/status/")) {
    try {
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid=tweetPhoto] > img",
        6000,
        (element) => {
          const tweetElement = element.closest('article[data-testid="tweet"]');
          // For us to save it, there only has to be one photo in total
          // Need to check that there isn't 2 photos in the DOM.
          const arialLabel = element.closest(
            "div[aria-labelledby]",
          )?.parentElement;
          const hasOnlyOnePhoto =
            arialLabel?.querySelectorAll("div[data-testid=tweetPhoto]")
              .length === 1;
          const hasOnlyOneText =
            arialLabel?.querySelectorAll("div[data-testid=tweetText]")
              .length === 1;

          console.log(
            {
              hasOnlyOnePhoto,
              hasOnlyOneText,
              element,
            },
            hasOnlyOnePhoto &&
              hasOnlyOneText &&
              !element.classList.contains("search-result") &&
              !tweetElement?.querySelector(
                'div[data-testid="tweet-text-show-more-link"]',
              ),
          );
          return (
            hasOnlyOnePhoto &&
            hasOnlyOneText &&
            !element.classList.contains("search-result") &&
            !tweetElement?.querySelector(
              'div[data-testid="tweet-text-show-more-link"]',
            )
          );
        },
      );

      const element = el.closest('article[data-testid="tweet"]');
      const tweetWithPhoto = element?.parentElement?.parentElement;
      console.log("tweetWithPhoto", tweetWithPhoto);
      if (tweetWithPhoto) {
        await setElement({
          tweetWithPhotoElement: tweetWithPhoto.outerHTML,
        });
      }
    } catch (e) {
      if (process.env.NODE_ENV === "development") {
        console.warn("Failed to save tweetWithPhotoElement element:", e);
      }
    }
  }
};
