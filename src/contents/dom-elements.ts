import { Storage } from "@plasmohq/storage";
import {
  formatCompactTimeAgo,
  setDeepestFirstBranchLeafText,
  setDeepestLastBranchLeafText,
  waitForElementInsideParent,
} from "~contents/utils";
import type { Tweet } from "~shared/tweets";

const storage = new Storage({
  area: "local",
  copiedKeyList: [
    "photoElement",
    "tweetElement",
    "loadingElement",
    "verifiedBadge",
    "avatarElement",
    "goldVerifiedBadge",
  ],
});

void (async () => {
  try {
    const el = await waitForElementInsideParent(
      document.body,
      "div[data-testid=tweetPhoto] > img",
      6000,
      (element) => {
        // Need to check that there isn't 2 photos in the DOM.
        return (
          element.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.parentElement.querySelectorAll(
            "img",
          ).length === 1
        );
      },
    );

    // Make sure, from the href, that it's only one photo

    const element =
      el.parentElement.parentElement.parentElement.parentElement.parentElement
        .parentElement.parentElement.parentElement.parentElement.parentElement;
    console.log("Saved photo element to storage");
    await storage.set("photoElement", element.outerHTML);
  } catch (e) {
    console.log("Didn't find photo element in the DOM");
  }
})();

void (async () => {
  const el = await waitForElementInsideParent(
    document.body,
    "div[role=progressbar]",
  );
  const clone = el.cloneNode(true) as HTMLDivElement;
  clone.id = "loading-element";
  await storage.set("loadingElement", clone.outerHTML);
})();

void (async () => {
  const el = await waitForElementInsideParent(
    document.body,
    'svg[data-testid="icon-verified"] path[fill="#d18800"]',
    60000,
  );
  await storage.set(
    "goldVerifiedBadge",
    (el.parentNode.parentNode.parentNode as HTMLElement).outerHTML,
  );
})();

void (async () => {
  try {
    const el = await waitForElementInsideParent(
      document.body,
      'svg[data-testid="icon-verified"]',
      60000,
    );
    const paths = el.querySelectorAll("path");

    if (paths.length === 1) {
      // Here, ensure the logic for DOM traversal is solid and won't break easily.
      // This is just an example and might not directly apply to your use case.
      const clone = el.cloneNode(true) as HTMLElement; // Cloning the SVG itself
      // Store the clone's outerHTML in storage however you need to.
      await storage.set("verifiedBadge", clone.outerHTML);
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
  );
  const img = await waitForElementInsideParent(el, "img");
  const clone = el.cloneNode(true) as HTMLDivElement;
  await storage.set("avatarElement", clone.outerHTML);
})();

if (!window.location.pathname.includes("/status/")) {
  void (async () => {
    try {
      const el = (await waitForElementInsideParent(
        document.body,
        'article[data-testid="tweet"]',
        6000,
        (element) => {
          const condition =
            !element.querySelector("video") &&
            !element.querySelector("[aria-labelledby]") &&
            !element.classList.contains("search-result") &&
            Boolean(element.querySelector('div[data-testid="tweetText"]'));
          return condition;
        },
      )) as HTMLDivElement;

      const element = el.parentElement.parentElement.cloneNode(
        true,
      ) as HTMLDivElement;
      await storage.set("tweetElement", element.outerHTML);
    } catch (e) {
      console.log("Didn't find tweet element in the DOM");
    }
  })();
}

export const getTweetElement = async () => {
  const elString = await storage.get("tweetElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getLoadingElement = async () => {
  const elString = await storage.get("loadingElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  const el = tempDiv.firstChild as HTMLDivElement;
  el.setAttribute("style", "padding-top: 16px; padding-bottom: 16px;");
  return el;
};

export const getPhotoElement = async () => {
  const elString = await storage.get("photoElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getVerifiedBadge = async () => {
  const elString = await storage.get("verifiedBadge");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getGoldVerifiedBadge = async () => {
  const elString = await storage.get("goldVerifiedBadge");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getAvatarElement = async () => {
  const elString = await storage.get("avatarElement");
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = elString;
  return tempDiv.firstChild as HTMLDivElement;
};

export const getAvatar = async (avatarUrl: string) => {
  const avatarElement = await getAvatarElement();
  console.log(avatarElement, "AVATAR ELEMENT");
  if (!avatarElement) {
    return;
  }
  const img = avatarElement.querySelector("img");
  img.src = avatarUrl;

  // Set the background image as well on the sibling div
  (img.previousElementSibling as HTMLElement).style.backgroundImage =
    `url(${avatarUrl})`;

  // Also change the href
  const a = avatarElement.querySelector("a");
  if (a) {
    a.href = avatarUrl;
  } else {
    console.log("a is null", avatarElement);
  }

  return avatarElement;
};

export const getPhoto = async (media: Tweet["mediaElements"][0]) => {
  const photoElement = (await getPhotoElement()).cloneNode(
    true,
  ) as HTMLDivElement;
  if (!photoElement) {
    return;
  }
  try {
    const img = photoElement
      .querySelector("img")
      .cloneNode(true) as HTMLImageElement;
    img.className = "";
    img.style.width = "100%";
    img.src = media.src;
    img.alt = media.alt;
    console.log(photoElement, "PHOTO ELEMENT");
    photoElement.children[0].children[0].children[0].innerHTML = "";
    photoElement.children[0].children[0].children[0].appendChild(img);
    // @ts-ignore
    photoElement.children[0].children[0].children[0].style = "";
    photoElement.children[0].children[0].replaceChildren(
      photoElement.children[0].children[0].children[0],
    );

    photoElement.style.marginTop = "12px";
    photoElement.id = "photo-element";
    return photoElement;
  } catch (e) {
    console.log("Error setting photo:", e, photoElement);
    throw e;
  }
};

export const getBody = (tweetElement: HTMLDivElement, content: string) => {
  const bodyElement = tweetElement
    .querySelector('div[data-testid="tweetText"]')
    .cloneNode(true) as HTMLDivElement;
  bodyElement.textContent = content;
  bodyElement.id = "injected-body";
  return bodyElement;
};

export const getUserName = async (
  tweetElement: HTMLDivElement,
  tweet: Tweet,
) => {
  const userNameElement = tweetElement
    .querySelector('div[data-testid="User-Name"]')
    .cloneNode(true) as HTMLDivElement;
  const aTags = userNameElement.querySelectorAll("a");
  aTags[0].href = tweet.username;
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
    console.log("aTags[2] is null", aTags);
  }

  if (tweet.verified) {
    aTags[0].querySelectorAll("div > div > span")[1].innerHTML = (
      await getVerifiedBadge()
    ).outerHTML;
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
