import invariant from "tiny-invariant";
import { defineContentScript } from "wxt/sandbox";

import type { Tweet } from "../shared/tweets";
import {
  compactNumber,
  formatCompactTimeAgo,
  setDeepestFirstBranchLeafText,
  setDeepestLastBranchLeafText,
  waitForElementInsideParent,
} from "../utils";
import type { CapturedElements } from "../utils/storage";
import {
  capturedElementsItem,
  setElement,
  settingsItem,
} from "../utils/storage";
import { startCapturingTweetWithPhoto } from "./content/templates/tweet-with-photo";
import { startCapturingTweetWithVideo } from "./content/templates/tweet-with-video";
import { startCapturingTweetWithoutPhoto } from "./content/templates/tweet-without-photo";

export const toElement = (html: string | undefined) => {
  if (!html) {
    throw new Error("HTML is required");
  }
  const template = document.createElement("div");
  template.innerHTML = html;
  return template.firstChild as HTMLElement;
};

export const getElement = async (elementKey: keyof CapturedElements) => {
  return toElement((await capturedElementsItem.getValue())[elementKey]);
};

export const getAvatar = async (tweet: Tweet) => {
  const avatarElement = toElement(
    (await capturedElementsItem.getValue()).avatarElement,
  );

  const img = avatarElement.querySelector("img");
  invariant(img, "Element not found");
  img.src = tweet.avatarUrl;

  // Set the background image as well on the sibling div
  (img.previousElementSibling as HTMLElement).style.backgroundImage =
    `url(${tweet.avatarUrl})`;

  // Also change the href
  const a = avatarElement.querySelector("a");
  if (a) {
    a.href = tweet.username;
  } else {
    console.warn("a is null", avatarElement);
  }

  return avatarElement;
};

export const getBody = async (content: string) => {
  const bodyElement = (await getElement("tweetWithoutPhotoElement"))
    .querySelector('div[data-testid="tweetText"]')
    ?.cloneNode(true) as HTMLDivElement;
  bodyElement.textContent = content;
  bodyElement.id = "injected-body";
  return bodyElement;
};

export const getBodyWithPhoto = async (tweet: Tweet, imageSrc: string) => {
  const clone = (await getElement("tweetWithPhotoElement")).cloneNode(
    true,
  ) as HTMLDivElement;
  const bodyElement = clone.querySelector('div[data-testid="tweetText"]');
  invariant(bodyElement, "Body element not found");
  invariant(tweet.content, "Tweet content not found");
  bodyElement.textContent = tweet.content;
  bodyElement.id = "injected-body-photo";
  const img: HTMLImageElement | null = clone.querySelector(
    'div[data-testid="tweetPhoto"] img',
  );
  invariant(img, "Tweet image not found");
  img.src = imageSrc;
  (img.previousElementSibling as HTMLDivElement).style.backgroundImage =
    `url(${imageSrc})`;
  const tweetPhoto = clone.querySelector('div[data-testid="tweetPhoto"]');
  invariant(tweetPhoto, "Tweet photo not found");
  const a = tweetPhoto.closest("a");
  invariant(a, "Tweet photo a not found");
  a.href = tweet.username + "/status/" + tweet.tweetId;

  const newDiv = document.createElement("div");
  invariant(bodyElement.parentElement, "Body element not found");
  invariant(
    bodyElement.parentElement.nextElementSibling,
    "Body element not found",
  );
  newDiv.replaceChildren(
    bodyElement.parentElement,
    bodyElement.parentElement.nextElementSibling,
  );
  return newDiv;
};

export const getUserName = async (
  tweetElement: HTMLElement,
  tweet: Tweet & { score?: number },
) => {
  const usernameDiv = tweetElement.querySelector(
    'div[data-testid="User-Name"]',
  );
  invariant(usernameDiv, "Username div not found");
  const userNameElement = usernameDiv.cloneNode(true) as HTMLDivElement;
  const aTags = userNameElement.querySelectorAll("a");
  invariant(aTags[0], "Tweet user name not found");
  aTags[0].href = tweet.username;
  aTags[0].querySelectorAll("img").forEach((img) => img.remove());
  const iconVerified = aTags[0].querySelector(
    'svg[data-testid="icon-verified"]',
  );
  invariant(iconVerified, "Verified icon not found");

  iconVerified.closest("div[dir]")?.remove();
  Array.from(
    aTags[0].querySelector("div[dir]")?.firstElementChild?.children ?? [],
  ).forEach((el, i) => {
    if (i === 0) {
      return;
    }
    el.remove();
  });
  setDeepestFirstBranchLeafText(aTags[0], tweet.displayName);
  invariant(aTags[1], "Tweet user name not found");
  aTags[1].href = tweet.username;
  setDeepestFirstBranchLeafText(aTags[1], "@" + tweet.username);
  if (aTags[2]) {
    aTags[2].href = tweet.username + "/status/" + tweet.tweetId;
    setDeepestFirstBranchLeafText(
      aTags[2],
      formatCompactTimeAgo(new Date(tweet.timestamp)),
    );
  } else {
    console.warn("aTags[2] is null", aTags);
  }

  if (tweet.goldVerified) {
    invariant(aTags[0].firstElementChild, "Verified icon not found");
    aTags[0].firstElementChild.appendChild(
      (await getElement("goldVerifiedBadgeElement")) ??
        (await getElement("verifiedBadgeElement")),
    );
  } else if (tweet.verified) {
    invariant(aTags[0].firstElementChild, "Verified icon not found");
    aTags[0].firstElementChild.appendChild(
      await getElement("verifiedBadgeElement"),
    );
  }

  const settings = await settingsItem.getValue();

  if (tweet.score && settings.displayScores) {
    // console.warn(
    //   aTags[2].parentElement,
    //   aTags[2].parentElement.previousElementSibling,
    // );
    invariant(
      aTags[2]?.parentElement?.previousElementSibling,
      "Score not found",
    );

    const dot = aTags[2].parentElement.previousElementSibling.cloneNode(true);
    const scoreElement = aTags[2].parentElement.cloneNode(true);
    aTags[2].parentElement.append(dot);
    aTags[2].parentElement.append(scoreElement);
    invariant(scoreElement.firstChild?.firstChild, "Score element not found");
    scoreElement.firstChild.firstChild.replaceWith(tweet.score.toFixed(2));
  }

  return userNameElement;
};

export const getBase = (tweetElement: HTMLElement) => {
  let currentElement = tweetElement.cloneNode(true) as HTMLDivElement;

  // Traverse to the 5th level
  for (let i = 0; i < 4; i++) {
    // Start from 0, after 4 iterations, you will be at the 5th level
    if (!currentElement.children.length) {
      console.error("The tree does not have enough levels.");
      return; // Exit if there are not enough levels
    }
    currentElement = currentElement.children[0] as HTMLDivElement; // Move to the next level (first child)
  }

  // Now, `currentElement` is the 5th level in the DOM tree
  // Remove all child nodes from the current element (the start of the last 5 levels)
  while (currentElement.firstChild) {
    currentElement.removeChild(currentElement.firstChild);
  }
  const base =
    currentElement.parentElement?.parentElement?.parentElement?.parentElement;
  invariant(base, "Base element not found");
  const baseTweet = base.querySelector('article[data-testid="tweet"]');
  invariant(baseTweet, "Tweet element not found");
  baseTweet.classList.add("search-result");
  return base;
};

export const getInteractionsSection = (
  tweetElement: HTMLElement,
  interactions: Tweet["interactions"],
) => {
  try {
    const group = tweetElement
      .querySelector('div[role="group"]')
      ?.parentElement?.parentElement?.cloneNode(true) as
      | HTMLDivElement
      | undefined;
    invariant(group, "Group element not found");
    const replyElement = group.querySelector('[data-testid="reply"]');
    invariant(replyElement, "Reply element not found");
    setDeepestLastBranchLeafText(
      replyElement,
      interactions.replies
        ? compactNumber(interactions.replies).toString()
        : "",
    );
    const likeElement = group.querySelector('[data-testid="like"]');
    invariant(likeElement, "Like element not found");
    setDeepestLastBranchLeafText(
      likeElement,
      interactions.likes ? compactNumber(interactions.likes).toString() : "",
    );
    const retweetElement = group.querySelector('[data-testid="retweet"]');
    invariant(retweetElement, "Retweet element not found");
    setDeepestLastBranchLeafText(
      retweetElement,
      interactions.retweets
        ? compactNumber(interactions.retweets).toString()
        : "",
    );

    // setDeepestLastBranchLeafText(group.querySelector('div[data-testid="bookmark"]'), interactions.bookmarks.toString());
    const viewsElement = group.querySelector("a");
    if (viewsElement) {
      setDeepestLastBranchLeafText(
        viewsElement,
        interactions.views ? compactNumber(interactions.views).toString() : "",
      );
    }

    return group;
  } catch (e) {
    console.error("Error setting interactions section:", e, tweetElement);
  }

  return document.createElement("div");
};

export default defineContentScript({
  matches: ["https://twitter.com/*", "https://x.com/*"],
  main() {
    void (async () => {
      const el = await waitForElementInsideParent(
        document.body,
        "div[role=progressbar] > div > svg",
      );
      const clone = el?.parentElement?.parentElement?.cloneNode(
        true,
      ) as HTMLDivElement;
      clone.id = "loading-element";
      await setElement({ loadingElement: clone.outerHTML });
    })();

    void (async () => {
      try {
        const el = await waitForElementInsideParent(
          document.body,
          'svg[data-testid="icon-verified"] path[fill="#829aab"]',
          600000,
        );
        await setElement({
          silverVerifiedBadgeElement: (
            el?.parentNode?.parentNode?.parentNode as HTMLElement
          ).outerHTML,
        });
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Failed to save gold verified badge:", error);
        }
      }
    })();

    void (async () => {
      try {
        const el = await waitForElementInsideParent(
          document.body,
          'svg[data-testid="icon-verified"] path[fill="#d18800"]',
          600000,
        );
        await setElement({
          goldVerifiedBadgeElement: (
            el?.parentNode?.parentNode?.parentNode as HTMLElement
          ).outerHTML,
        });
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Failed to save gold verified badge:", error);
        }
      }
    })();

    void (async () => {
      try {
        const el = await waitForElementInsideParent(
          document.body,
          'svg[data-testid="icon-verified"]',
          600000,
        );
        invariant(el, "Element not found");
        const paths = el.querySelectorAll("path");

        if (paths.length === 1) {
          // Here, ensure the logic for DOM traversal is solid and won't break easily.
          // This is just an example and might not directly apply to your use case.
          const clone = el.cloneNode(true) as HTMLElement; // Cloning the SVG itself
          // Store the clone's outerHTML in storage however you need to.
          await setElement({ verifiedBadgeElement: clone.outerHTML });
          return;
        }
      } catch (error) {
        console.error("Failed to save verified badge:", error);
      }
    })();

    void (async () => {
      const el = await waitForElementInsideParent(
        document.body,
        'div[data-testid="Tweet-User-Avatar"]',
        600000,
        (element) => {
          const parent = element.closest('article[data-testid="tweet"]');
          invariant(parent, "Parent not found");
          return !parent.querySelector(
            'svg[data-testid="icon-verified"] path[fill="#d18800"]',
          );
        },
      );
      invariant(el, "Element not found");
      await waitForElementInsideParent(el, "img");
      const clone = el.cloneNode(true) as HTMLDivElement;
      await setElement({ avatarElement: clone.outerHTML });
    })();

    void startCapturingTweetWithoutPhoto();
    void startCapturingTweetWithPhoto();
    void startCapturingTweetWithVideo();
  },
});
