import invariant from "tiny-invariant";
import { defineContentScript } from "wxt/sandbox";

import { noop } from "@acme/ts-utils";

import logo from "../assets/input.svg";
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
import { startCapturingAvatar } from "./content/templates/avatar";
import { startCapturingLoading } from "./content/templates/loading";
import { startCapturingTweetWithPhoto } from "./content/templates/tweet-with-photo";
import { startCapturingTweetWithVideo } from "./content/templates/tweet-with-video";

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

export const getElement = async (elementKey: keyof CapturedElements) => {
  try {
    return toElement((await capturedElementsItem.getValue())[elementKey]);
  } catch (error) {
    console.warn("Element not found", elementKey);
    noop();
  }
};

export const getElementOrThrow = async (elementKey: keyof CapturedElements) => {
  try {
    return toElement((await capturedElementsItem.getValue())[elementKey]);
  } catch (error) {
    console.log(process.env.NODE_ENV);
    if (process.env.NODE_ENV === "development") {
      console.warn("Element not found", elementKey);
    }
    throw error;
  }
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

export const getBody = async (tweet: Tweet) => {
  const tweetElement = await getElementOrThrow("tweetWithPhotoElement");
  const tweetText = tweetElement
    .querySelector('div[data-testid="tweetText"]')
    ?.cloneNode(true) as HTMLDivElement;

  tweetText.replaceChildren(toElement(tweet.contentRaw));
  tweetText.id = "injected-body";
  tweetElement
    .querySelector('[data-testid="tweetPhoto"]')
    ?.closest("[aria-labelledby]")
    ?.remove();
  return tweetText;
};

export const getBodyWithPhoto = async (tweet: Tweet) => {
  const clone = (await getElementOrThrow("tweetWithPhotoElement")).cloneNode(
    true,
  ) as HTMLDivElement;
  const bodyElement = clone.querySelector('div[data-testid="tweetText"]');
  invariant(bodyElement, "Body element not found");
  invariant(tweet.content, "Tweet content not found");
  bodyElement.replaceChildren(toElement(tweet.contentRaw));
  bodyElement.id = "injected-body-photo";
  const img: HTMLImageElement | null = clone.querySelector(
    'div[data-testid="tweetPhoto"] img',
  );
  invariant(img, "Tweet image not found");
  const image = tweet.mediaElements[0];
  invariant(image, "Tweet image not found");
  img.src = image.src;
  (img.previousElementSibling as HTMLDivElement).style.backgroundImage =
    `url(${image.src})`;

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

export const getBodyWithVideo = async (tweet: Tweet) => {
  const clone = (await getElementOrThrow("tweetWithVideoElement")).cloneNode(
    true,
  ) as HTMLDivElement;
  const bodyElement = clone.querySelector('div[data-testid="tweetText"]');
  invariant(bodyElement, "Body element not found");
  invariant(tweet.content, "Tweet content not found");
  bodyElement.replaceChildren(toElement(tweet.contentRaw));
  bodyElement.id = "injected-body-photo";

  console.log("bodyEleemntPhoto", bodyElement, tweet.contentRaw);

  // Remove "from" if it's there
  clone
    .querySelector('div[data-testid="tweetPhoto"]')
    ?.parentElement?.parentElement?.nextElementSibling?.remove();

  const videoToReplace: HTMLVideoElement | null = clone.querySelector("video");
  invariant(videoToReplace, "Tweet image not found");
  const video = tweet.mediaElements[0];
  invariant(video, "Tweet image not found");
  invariant(video.src, "Thumbnail not found");
  videoToReplace.setAttribute("poster", video.src);
  videoToReplace.querySelector("source")?.remove();

  // Let's replace the thumbnail if we end up with this version
  const tweetPhotoImg = clone.querySelector(
    'div[data-testid="tweetPhoto"] img',
  );
  tweetPhotoImg?.setAttribute("src", video.src);
  if (tweetPhotoImg) {
    (
      tweetPhotoImg.previousElementSibling as HTMLElement
    ).style.backgroundImage = `url(${video.src})`;
  }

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
    void startCapturingTweetWithPhoto();
    void startCapturingTweetWithVideo();
    void startCapturingAvatar();
    void startCapturingLoading();

    const image = document.createElement("img");
    image.src = logo;
    document.body.append(image);
    waitForElementInsideParent(
      document.body,
      '[data-testid="tweet"]',
      10000,
    ).then((el) => {
      console.log("found", el);
      el.append(image);
    });
  },
});
