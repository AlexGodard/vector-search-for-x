import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingTweetWithPhoto = async () => {
  if (!window.location.pathname.includes("/status/")) {
    const existingEl = await capturedElementsItem.getValue();
    try {
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid=tweetPhoto] > img",
        existingEl.tweetWithPhotoElement ? 6000 : 1000 * 60 * 60,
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

      el
        .closest('div[data-testid="tweetPhoto"]')
        ?.children[0]?.setAttribute("style", "visibility: visible;");
      (el as HTMLElement).style.opacity = "1";

      const element = el.closest('article[data-testid="tweet"]');
      const tweetWithPhoto = element?.parentElement?.parentElement;
      if (tweetWithPhoto) {
        await setElement({
          tweetWithPhotoElement: tweetWithPhoto.outerHTML,
        });
      }
    } catch (e) {
      if (process.env.NODE_ENV === "development") {
        // console.warn("Failed to save tweetWithPhotoElement element:", e);
      }
    }
  }
};
