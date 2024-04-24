import { waitForElementInsideParent } from "~contents/utils";
import { localStorage, storage } from "~storage";

if (!window.location.pathname.includes("/status/")) {
  void (async () => {
    try {
      console.log("Looking for tweetWithPhotoElement element in the DOM");
      const el = await waitForElementInsideParent(
        document.body,
        "div[data-testid=tweetPhoto] > img",
        6000,
        (element) => {
          // For us to save it, there only has to be one photo in total
          // Need to check that there isn't 2 photos in the DOM.
          const arialLabel = element.closest(
            "div[aria-labelledby]",
          ).parentElement;
          const hasOnlyOnePhoto =
            arialLabel.querySelectorAll("div[data-testid=tweetPhoto]")
              .length === 1;
          const hasOnlyOneText =
            arialLabel.querySelectorAll("div[data-testid=tweetText]").length ===
            1;
          return (
            hasOnlyOnePhoto &&
            hasOnlyOneText &&
            !element.classList.contains("search-result") &&
            !element.querySelector(
              'div[data-testid="tweet-text-show-more-link"]',
            )
          );
        },
      );

      // Make sure, from the href, that it's only one photo

      console.log(el, el.closest('article[data-testid="tweet"]'));
      const element = el.closest('article[data-testid="tweet"]');
      console.log("Saved tweetWithPhotoElement element to storage");
      console.log(element.parentElement.parentElement.outerHTML);
      await localStorage.set(
        "tweetWithPhotoElement",
        element.parentElement.parentElement.outerHTML,
      );
    } catch (e) {
      console.log("Didn't find tweetWithPhotoElement element in the DOM", e);
    }
  })();
}
