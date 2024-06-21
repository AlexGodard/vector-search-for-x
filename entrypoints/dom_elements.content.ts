import invariant from "tiny-invariant";
import { defineContentScript } from "wxt/sandbox";

import logo from "../assets/input.svg";
import type { Tweet } from "../shared/tweets";
import {
  compactNumber,
  formatCompactTimeAgo,
  setDeepestFirstBranchLeafText,
  setDeepestLastBranchLeafText,
  waitForElementInsideParent,
} from "../utils";
import {
  capturedElementsItem,
  setElement,
  settingsItem,
} from "../utils/storage";

export const toElement = (html: string | undefined): HTMLElement => {
  if (!html) {
    throw new Error("HTML is required");
  }
  const template = document.createElement("div");
  template.innerHTML = html;

  if (template.childNodes.length > 1) {
    const wrapper = document.createElement("div");
    while (template.firstChild) {
      wrapper.appendChild(template.firstChild);
    }
    return wrapper;
  }

  return template.firstChild as HTMLElement;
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
    a.href = tweet.displayName;
  } else {
    console.warn("a is null", avatarElement);
  }

  return avatarElement;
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
  invariant(userNameElement.children[0], "Username not found");
  userNameElement.replaceChild(
    toElement(tweet.displayNameRaw),
    userNameElement.children[0],
  );
  userNameElement
    .querySelector("[style]")
    ?.setAttribute("style", "color: inherit;");
  const aTags = userNameElement.querySelectorAll("a");
  invariant(aTags[1], "Tweet user name not found");
  aTags[1].href = tweet.handle;
  setDeepestFirstBranchLeafText(aTags[1], "@" + tweet.handle);
  if (aTags[2]) {
    aTags[2].href = tweet.handle + "/status/" + tweet.tweetId;
    setDeepestFirstBranchLeafText(
      aTags[2],
      formatCompactTimeAgo(new Date(tweet.timestamp)),
    );
  } else {
    console.warn("aTags[2] is null", aTags);
  }

  const settings = await settingsItem.getValue();

  if (tweet.score && settings.displayScores) {
    // console.warn(
    //   aTags[2].parentElement,
    //   aTags[2].parentElement.previousElementSibling,
    // );
    invariant(
      aTags[2]?.parentElement?.previousElementSibling,
      () => "Score not found",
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
      const clone = el.parentElement?.parentElement?.cloneNode(
        true,
      ) as HTMLDivElement;
      clone.id = "loading-element";
      await setElement({ loadingElement: clone.outerHTML });
    })();
    const image = document.createElement("img");
    image.src = logo;
    document.body.append(image);
    void waitForElementInsideParent(
      document.body,
      '[data-testid="tweet"]',
      10000,
    ).then((el) => {
      el.append(image);
    });
  },
});
