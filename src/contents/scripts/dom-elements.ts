import {
  formatCompactTimeAgo,
  setDeepestFirstBranchLeafText,
  setDeepestLastBranchLeafText,
  waitForElementInsideParent,
} from "~contents/scripts/utils";
import type { Tweet } from "~shared/tweets";
import { localStorage } from "~storage";
import { getSettings } from "~utils";

void (async () => {
  const el = await waitForElementInsideParent(
    document.body,
    "div[role=progressbar] > div > svg",
  );
  const clone = el.parentElement.parentElement.cloneNode(
    true,
  ) as HTMLDivElement;
  clone.id = "loading-element";
  await localStorage.set("loadingElement", clone.outerHTML);
})();

void (async () => {
  try {
    const el = await waitForElementInsideParent(
      document.body,
      'svg[data-testid="icon-verified"] path[fill="#d18800"]',
      600000,
    );
    await localStorage.set(
      "goldVerifiedBadge",
      (el.parentNode.parentNode.parentNode as HTMLElement).outerHTML,
    );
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
    const paths = el.querySelectorAll("path");

    if (paths.length === 1) {
      // Here, ensure the logic for DOM traversal is solid and won't break easily.
      // This is just an example and might not directly apply to your use case.
      const clone = el.cloneNode(true) as HTMLElement; // Cloning the SVG itself
      // Store the clone's outerHTML in storage however you need to.
      await localStorage.set("verifiedBadge", clone.outerHTML);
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
      return !parent.querySelector(
        'svg[data-testid="icon-verified"] path[fill="#d18800"]',
      );
    },
  );
  const img = await waitForElementInsideParent(el, "img");
  const clone = el.cloneNode(true) as HTMLDivElement;
  await localStorage.set("avatarElement", clone.outerHTML);
})();

export const getLoadingElement = async () => {
  const elString = await localStorage.get("loadingElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  const el = tempDiv.firstChild as HTMLDivElement;
  el.setAttribute("style", "padding-top: 16px; padding-bottom: 16px;");
  return el;
};

export const getTweetWithoutPhotoElement = async () => {
  const elString = await localStorage.get("tweetWithoutPhotoElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getTweetWithPhotoElement = async () => {
  const elString = await localStorage.get("tweetWithPhotoElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getVerifiedBadge = async () => {
  const elString = await localStorage.get("verifiedBadge");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getGoldVerifiedBadge = async () => {
  const elString = await localStorage.get("goldVerifiedBadge");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getAvatarElement = async () => {
  const elString = await localStorage.get("avatarElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getAvatar = async (tweet: Tweet) => {
  const avatarElement = await getAvatarElement();
  if (!avatarElement) {
    return;
  }
  const img = avatarElement.querySelector("img");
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
  const bodyElement = (await getTweetWithoutPhotoElement())
    .querySelector('div[data-testid="tweetText"]')
    .cloneNode(true) as HTMLDivElement;
  bodyElement.textContent = content;
  bodyElement.id = "injected-body";
  return bodyElement;
};

export const getBodyWithPhoto = async (tweet: Tweet, imageSrc: string) => {
  const tweetWithPhotoElement = await getTweetWithPhotoElement();
  const clone = tweetWithPhotoElement.cloneNode(true) as HTMLDivElement;
  const bodyElement = clone.querySelector('div[data-testid="tweetText"]');
  bodyElement.textContent = tweet.content;
  bodyElement.id = "injected-body-photo";
  const img = clone.querySelector(
    'div[data-testid="tweetPhoto"] img',
  ) as HTMLImageElement;
  img.src = imageSrc;
  (img.previousElementSibling as HTMLDivElement).style.backgroundImage =
    `url(${imageSrc})`;
  clone.querySelector('div[data-testid="tweetPhoto"]').closest("a").href =
    tweet.username + "/status/" + tweet.tweetId;

  const newDiv = document.createElement("div");
  newDiv.replaceChildren(
    bodyElement.parentElement,
    bodyElement.parentElement.nextElementSibling,
  );
  return newDiv;
};

export const getUserName = async (
  tweetElement: HTMLDivElement,
  tweet: Tweet & { score?: number },
) => {
  const userNameElement = tweetElement
    .querySelector('div[data-testid="User-Name"]')
    .cloneNode(true) as HTMLDivElement;
  const aTags = userNameElement.querySelectorAll("a");
  aTags[0].href = tweet.username;
  aTags[0].querySelectorAll("img").forEach((img) => img.remove());
  aTags[0]
    .querySelector('svg[data-testid="icon-verified"]')
    ?.closest("div[dir]")
    ?.remove();
  Array.from(
    aTags[0].querySelector("div[dir]").firstElementChild.children,
  ).forEach((el, i) => {
    if (i === 0) {
      return;
    }
    el.remove();
  });
  setDeepestFirstBranchLeafText(aTags[0], tweet.displayName);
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
    aTags[0].firstElementChild.appendChild(
      (await getGoldVerifiedBadge()) || (await getVerifiedBadge()),
    );
  } else if (tweet.verified) {
    aTags[0].firstElementChild.appendChild(await getVerifiedBadge());
  }

  const settings = await getSettings();

  if (tweet.score && settings.displayScores) {
    // console.warn(
    //   aTags[2].parentElement,
    //   aTags[2].parentElement.previousElementSibling,
    // );
    const dot = aTags[2].parentElement.previousElementSibling.cloneNode(true);
    const scoreElement = aTags[2].parentElement.cloneNode(true);
    aTags[2].parentElement.append(dot);
    aTags[2].parentElement.append(scoreElement);
    scoreElement.firstChild.firstChild.replaceWith(tweet.score.toFixed(2));
  }

  return userNameElement;
};

export const getBase = (tweetElement: HTMLDivElement) => {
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
    currentElement.parentElement.parentElement.parentElement.parentElement;
  base
    .querySelector('article[data-testid="tweet"]')
    .classList.add("search-result");
  return currentElement.parentElement.parentElement.parentElement.parentElement;
};

export const getInteractionsSection = (
  tweetElement: HTMLDivElement,
  interactions: Tweet["interactions"],
) => {
  try {
    const group = tweetElement
      .querySelector('div[role="group"]')
      .parentElement.parentElement.cloneNode(true) as HTMLDivElement;
    setDeepestLastBranchLeafText(
      group.querySelector('div[data-testid="reply"]'),
      interactions.replies
        ? compactNumber(interactions.replies).toString()
        : "",
    );
    setDeepestLastBranchLeafText(
      group.querySelector('div[data-testid="like"]'),
      interactions.likes ? compactNumber(interactions.likes).toString() : "",
    );
    setDeepestLastBranchLeafText(
      group.querySelector('div[data-testid="retweet"]'),
      interactions.retweets
        ? compactNumber(interactions.retweets).toString()
        : "",
    );
    // setDeepestLastBranchLeafText(group.querySelector('div[data-testid="bookmark"]'), interactions.bookmarks.toString());
    if (group.querySelector("a")) {
      setDeepestLastBranchLeafText(
        group.querySelector("a"),
        interactions.views ? compactNumber(interactions.views).toString() : "",
      );
    }

    return group;
  } catch (e) {
    console.error("Error setting interactions section:", e, tweetElement);
  }

  return document.createElement("div");
};

export const compactNumber = (num: number) => {
  if (num >= 1000 && num < 1000000) {
    return (num / 1000).toFixed(1) + "K";
  } else if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  } else {
    return num.toString();
  }
};
