import invariant from "tiny-invariant";
import { defineContentScript } from "wxt/sandbox";
import { z } from "zod";

import { noop } from "@acme/ts-utils";

import { tweetSchema } from "../shared/tweets";
import { throttle, waitForElementInsideParent } from "../utils";
import type { TweetsRepo } from "../utils/tweets-repo";
import { getTweetsRepo } from "../utils/tweets-repo";
import { sentry } from "./lib/sentry";

function waitForProgressBarToDisappear(tweetElement: Element) {
  return new Promise<void>((resolve) => {
    const progressBar = tweetElement.querySelector('div[role="progressbar"]');

    // If the progress bar doesn't exist, resolve immediately
    if (!progressBar) {
      resolve();
      return;
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.type === "childList" &&
          !tweetElement.contains(progressBar)
        ) {
          observer.disconnect();
          resolve();
          return;
        }
      }
    });

    observer.observe(tweetElement, { childList: true, subtree: true });
  });
}

function removeAllClasses(element?: Element | null) {
  if (!element) {
    return undefined;
  }
  // Create a deep clone of the element
  const clonedElement = element.cloneNode(true) as HTMLElement;

  // Recursive function to remove classes
  function removeClasses(el: HTMLElement): void {
    // Remove classes from the current element
    el.removeAttribute("class");

    // Recursively remove classes from child elements
    const children = el.children;
    for (const child of children) {
      if (child instanceof HTMLElement) {
        removeClasses(child);
      }
    }
  }

  // Apply the class removal to the cloned element
  removeClasses(clonedElement);

  return clonedElement;
}

const parseTweetElement = async (tweetElement: Element) => {
  const regex = new RegExp("UserAvatar-Container-.*");
  const allElements = Array.from(
    tweetElement.querySelectorAll("[data-testid]"),
  );
  const matchedElement = allElements.find((el) =>
    regex.test(el.getAttribute("data-testid") ?? ""),
  );
  if (matchedElement) {
    await waitForElementInsideParent(matchedElement, "img", 1201);
  }
  const avatars = tweetElement.querySelectorAll(
    '[data-testid="Tweet-User-Avatar"]',
  );
  const quotedTweet = avatars[1]?.closest('div[tabindex="0"][role="link"]');

  const getMainTweet = (element: Element) => {
    const clone = element.cloneNode(true) as Element;
    Array.from(clone.querySelectorAll('[data-testid="Tweet-User-Avatar"]'))
      .at(1)
      ?.closest('div[tabindex="0"][role="link"]')
      ?.parentElement?.remove();
    return clone;
  };
  const mainTweet = quotedTweet ? getMainTweet(tweetElement) : tweetElement;

  invariant(matchedElement, "matchedElement not found");
  const avatarUrl = matchedElement.querySelector("img")?.src;
  const handle = mainTweet
    .querySelector('[data-testid="User-Name"] a')
    ?.getAttribute("href")
    ?.replace("/", "");
  const displayNameRaw = removeAllClasses(
    mainTweet.querySelector('[data-testid="User-Name"] > div'),
  )?.outerHTML;
  const displayName = mainTweet.querySelector(
    '[data-testid="User-Name"] div[dir="ltr"]',
  )?.textContent;
  const timestamp = mainTweet.querySelector("time")?.dateTime;
  const content = mainTweet.querySelector(
    '[data-testid="tweetText"]',
  )?.textContent;
  const contentRaw = removeAllClasses(
    mainTweet.querySelector('[data-testid="tweetText"]'),
  )?.innerHTML;
  const interactionsElement = mainTweet
    .querySelector('[data-testid="reply"]')
    ?.closest('div[role="group"]');
  invariant(interactionsElement, "Interactions element not found");
  const counts = interactionsElement
    .getAttribute("aria-label")
    ?.split(",")
    .map((val) => parseInt(val, 10));
  const ariaLabels = Array.from(
    interactionsElement.querySelectorAll("*[aria-label]"),
  );

  const parse = (element?: Element) => {
    if (!element) {
      return 0;
    }
    const parsedNumber = parseInt(
      element.getAttribute("aria-label") ?? "0",
      10,
    );
    if (!Number.isFinite(parsedNumber)) {
      return 0;
    }
    return parsedNumber;
  };

  const replies = parse(ariaLabels[0]);
  const retweets = parse(ariaLabels[1]);
  const likes = parse(ariaLabels[2]);
  const views = parse(ariaLabels[3]);

  // Take the number that's different from the others
  const bookmarks =
    counts?.find(
      (count) =>
        count !== replies &&
        count !== likes &&
        count !== retweets &&
        count !== views,
    ) ?? 0;

  const verifiedIcon = mainTweet.querySelector(
    '[data-testid="User-Name"] [data-testid="icon-verified"]',
  );

  const isProtected = Boolean(
    mainTweet.querySelector(
      '[data-testid="User-Name"] [data-testid="icon-lock"]',
    ),
  );

  const silverVerified = Boolean(
    verifiedIcon?.querySelector('path[fill="#829aab"]'),
  );

  const goldVerified = Boolean(
    verifiedIcon?.querySelector('path[fill="#d18800"]'),
  );

  const verified = Boolean(verifiedIcon);
  // Extracting social context to determine likedBy and repostedBy
  const socialContextElement = mainTweet.querySelector(
    '[data-testid="socialContext"]',
  );
  const socialContextText = socialContextElement?.textContent ?? "";
  let likedByDisplayName = null;
  let likedByHandle = null;
  let repostedByDisplayName = null;
  let repostedByHandle = null;

  // Distinguishing between liked and reposted based on the text content
  if (socialContextText.includes("liked")) {
    likedByDisplayName = socialContextText.replace(" liked", "");
    likedByHandle = mainTweet
      .querySelector("a")
      ?.getAttribute("href")
      ?.replace("/", "");
  } else if (socialContextText.includes("reposted")) {
    repostedByDisplayName = socialContextText.replace(" reposted", "");
    repostedByHandle = mainTweet
      .querySelector("a")
      ?.getAttribute("href")
      ?.replace("/", "");
  }

  const tweetPhotosElements = mainTweet.querySelectorAll(
    '[data-testid="tweetPhoto"]',
  );
  const mediaElements = [];
  for (const [index, tweetPhotoElement] of Array.from(
    tweetPhotosElements,
  ).entries()) {
    const [img, video] = await Promise.all([
      waitForElementInsideParent(tweetPhotoElement, "img", 500).catch(noop),
      waitForElementInsideParent(tweetPhotoElement, "video", 500).catch(noop),
    ]);

    if (video) {
      const videoThumbnail = video.getAttribute("poster");

      await waitForElementInsideParent(
        tweetPhotoElement,
        "[data-testid=videoComponent] div[dir] span",
        4000,
      ).catch(noop);

      const caption =
        Array.from(
          tweetPhotoElement.querySelectorAll(
            "[data-testid=videoComponent] div[dir]",
          ),
        )
          .map((el) => el.textContent)
          .filter(Boolean)
          .join(" - ") || "0:00";

      mediaElements.push({
        src: videoThumbnail,
        index,
        type: "video",
        caption,
      });
    } else if (img) {
      const imageUrl = img.closest("a")?.getAttribute("href");
      const imageSrc = img.getAttribute("src");
      const imageAltText = img.getAttribute("alt");
      mediaElements.push({
        url: imageUrl,
        alt: imageAltText,
        src: imageSrc,
        index,
        type: "photo",
      });
    }
  }

  const clickableLinks = mainTweet.querySelectorAll('div[role="link"]');
  let companyImage;
  let quoteTweet;
  if (clickableLinks[0]?.querySelector('img[draggable="false"]')) {
    companyImage = (
      clickableLinks[0].querySelector('img[draggable="false"]') as
        | HTMLImageElement
        | undefined
    )?.src;
  }
  if (quotedTweet) {
    // It's a quoted tweet... Let's parse everything again
    // There are no interactions though
    await waitForElementInsideParent(quotedTweet, "img").catch((error) => {
      console.error(
        "Error waiting for quoted tweet avatar",
        error,
        quotedTweet,
      );
    });
    const avatarUrl = quotedTweet.querySelector("img")?.src;
    const usernameSpans = quotedTweet.querySelectorAll(
      '[data-testid="User-Name"] span',
    );
    const handle = usernameSpans[
      usernameSpans.length - 2
    ]?.textContent?.replace("@", "");
    const displayName = quotedTweet.querySelector(
      '[data-testid="User-Name"] div[dir="ltr"]',
    )?.textContent;
    const displayNameRaw = removeAllClasses(
      quotedTweet.querySelector('[data-testid="User-Name"] div'),
    )?.outerHTML;
    const timestamp = quotedTweet.querySelector("time")?.dateTime;
    const quoteContent = quotedTweet.querySelector(
      '[data-testid="tweetText"]',
    )?.textContent;
    const quoteContentRaw = removeAllClasses(
      quotedTweet.querySelector('[data-testid="tweetText"]'),
    )?.innerHTML;
    const verified = Boolean(
      quotedTweet.querySelector('[data-testid="icon-verified"]'),
    );
    const silverVerified = Boolean(
      quotedTweet.querySelector(
        '[data-testid="icon-verified"] path[fill="#829aab"]',
      ),
    );
    const goldVerified = Boolean(
      quotedTweet.querySelector(
        '[data-testid="icon-verified"] path[fill="#d18800"]',
      ),
    );
    const quotedTweetPhotosElements = quotedTweet.querySelectorAll(
      '[data-testid="tweetPhoto"]',
    );
    const quoteTweetMediaElements = [];
    for (const [index, tweetPhotoElement] of Array.from(
      quotedTweetPhotosElements,
    ).entries()) {
      const mediaElement = await waitForElementInsideParent(
        tweetPhotoElement,
        "img",
        4000,
      ).catch(noop);
      const video = tweetPhotoElement.querySelector("video");

      if (!video && mediaElement) {
        const imageUrl = mediaElement.closest("a")?.getAttribute("href");
        const imageSrc = mediaElement.getAttribute("src");
        const imageAltText = mediaElement.getAttribute("alt");
        const newPhoto = {
          url: imageUrl,
          alt: imageAltText,
          src: imageSrc,
          caption: tweetPhotoElement.textContent,
          index,
          type: "photo",
        };
        quoteTweetMediaElements.push(newPhoto);
      }
      if (video) {
        const el = await waitForElementInsideParent(
          tweetPhotoElement,
          "[data-testid=videoComponent] div[dir] span",
          100000,
        );
        const videoThumbnail = video.getAttribute("poster");

        quoteTweetMediaElements.push({
          src: videoThumbnail,
          index,
          type: "video",
          caption: el.textContent,
        });
      }
    }
    quoteTweet = {
      isProtected: Boolean(
        quotedTweet.querySelector(
          '[data-testid="User-Name"] [data-testid="icon-lock"]',
        ),
      ),
      tweetId: quotedTweet
        .querySelector("a > time")
        ?.parentElement?.getAttribute("href")
        ?.split("/")
        .pop(),
      avatarUrl,
      handle,
      displayNameRaw,
      displayName,
      timestamp,
      content: quoteContent,
      contentRaw: quoteContentRaw,
      mediaElements: quoteTweetMediaElements,
      verified,
      silverVerified,
      goldVerified,
      isLongTweet: Boolean(
        quotedTweet.querySelector('[data-testid="tweet-text-show-more-link"]'),
      ),
    };
  }

  const progressBar = tweetElement.querySelector('div[role="progressbar"]');
  if (progressBar) {
    await waitForProgressBarToDisappear(tweetElement);
  }

  const cardWrapper = tweetElement.querySelector(
    '[data-testid="card.wrapper"]',
  );
  let embeddedLink;
  if (cardWrapper && !cardWrapper.querySelector('[data-testid="cardPoll"]')) {
    const smallMedia = cardWrapper.querySelector(
      '[data-testid="card.layoutSmall.media"]',
    );
    const largeMedia = cardWrapper.querySelector(
      '[data-testid="card.layoutLarge.media"]',
    );
    const href = cardWrapper.parentElement
      ?.querySelector("a")
      ?.getAttribute("href");
    if (smallMedia) {
      const thumbnailEl = await waitForElementInsideParent(
        cardWrapper,
        "img",
        1000,
      ).catch(() => {
        // console.error("Error waiting for thumbnail", error, cardWrapper);
        return undefined;
      });
      const thumbnail = thumbnailEl?.getAttribute("src");
      const meta = (smallMedia.nextSibling as HTMLElement).querySelectorAll(
        "span",
      );
      const domain = meta[0]?.textContent;
      const title = meta[2]?.textContent;
      const description = meta[4]?.textContent;
      embeddedLink = {
        size: "small",
        href,
        thumbnail,
        domain,
        title,
        description,
        isVideo: false,
      };
    } else if (largeMedia) {
      await waitForElementInsideParent(
        cardWrapper,
        "img[draggable=true]",
      ).catch((error) => {
        sentry.captureException(
          new Error("Error waiting for large media thumbnails", {
            cause: error,
          }),
        );
      });
      const thumbnail =
        cardWrapper
          .querySelector('img[draggable="true"]')
          ?.getAttribute("src") ??
        cardWrapper.querySelector("video")?.getAttribute("poster");
      const isVideo = Boolean(
        cardWrapper.querySelector("[data-testid='videoPlayer']"),
      );
      const caption = isVideo
        ? Array.from(
            cardWrapper.querySelectorAll(
              "[data-testid=videoComponent] div[dir]",
            ),
          ).at(-1)
        : cardWrapper.querySelector("a div[dir]");
      invariant(caption, "Caption is required");

      embeddedLink = {
        size: "large",
        href,
        thumbnail,
        caption: caption.textContent,
        captionRaw: removeAllClasses(caption)?.outerHTML,
        domain: cardWrapper.nextElementSibling?.textContent?.split(" ").at(-1),
        isVideo: isVideo,
      };
    }
  }

  const href = mainTweet
    .querySelector("a > time")
    ?.parentElement?.getAttribute("href");
  const tweetId = href?.split("/").pop();

  const isAd = !timestamp;

  return {
    href,
    tweetId,
    avatarUrl,
    handle,
    displayNameRaw,
    displayName,
    timestamp,
    content,
    contentRaw,
    isProtected,
    interactions: {
      replies,
      likes,
      bookmarks,
      views,
      retweets,
    },
    verified,
    silverVerified,
    goldVerified,
    mediaElements,
    likedBy: likedByHandle
      ? { displayName: likedByDisplayName, handle: likedByHandle }
      : undefined,
    repostedBy: repostedByHandle
      ? { displayName: repostedByDisplayName, handle: repostedByHandle }
      : undefined,
    socialContext: socialContextText,
    isLongTweet: Boolean(
      mainTweet.querySelector('[data-testid="tweet-text-show-more-link"]'),
    ),
    quoteTweet,
    companyImage,
    embeddedLink,
    isAd,
  };
};

// Function to handle the extraction of tweets from the page
async function handleTweet(tweetNode: Element, tweetsRepo: TweetsRepo) {
  // Loop through each tweet element and log its content

  if (
    window.location.pathname.includes("/search") ||
    window.location.pathname.includes("status")
  ) {
    return;
  }

  try {
    const tweetData = await parseTweetElement(tweetNode);
    if (tweetData.isAd) {
      return;
    }

    const now = new Date().toISOString();
    // Validate the data
    const tweet = tweetSchema.parse({
      ...tweetData,
      savedAt: now,
      embeddingsUpdatedAt: now,
    });
    // console.log({
    //   took: Number((performance.now() - t0).toFixed(3)),
    //   content: tweet.content,
    // });

    if (tweet.content) {
      await tweetsRepo.createOrUpdate(tweet);
    }
    // Add checkmark on tweet
    const div = tweetNode.querySelector('[data-testid="User-Name"]')
      ?.parentElement?.parentElement?.nextElementSibling;
    const checkmark = document.createElement("div");
    checkmark.setAttribute("style", "color: green;  margin-right: 6px;");
    checkmark.innerHTML = "&#10003;";
    div?.prepend(checkmark);
    div?.setAttribute(
      "style",
      "display: flex; flex-direction: row; align-items: center; line-height: initial;",
    );
  } catch (error) {
    console.warn(error);
    if (error instanceof z.ZodError && error.errors.length < 4) {
      console.error("Validation failed", error, JSON.stringify(error.errors));
    }
  }
}

export default defineContentScript({
  matches: ["https://x.com/*"],
  main() {
    const tweetsRepo = getTweetsRepo();

    const observer = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio === 1) {
            // Element is in the viewport, process it
            void handleTweet(entry.target, tweetsRepo);

            // Optionally, stop observing this element if it's a one-time operation
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: null, // observes elements in the viewport
        rootMargin: "0px",
        threshold: 1, // callback is executed when 10% of the element is visible
      },
    );

    // Function to start observing new elements
    const observeElements = throttle(() => {
      document.querySelectorAll('[data-testid="tweet"]').forEach((element) => {
        observer.observe(element);
      });
    }, 1000);

    // Initial observation
    observeElements();

    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        // Check if the mutation added any nodes
        if (mutation.addedNodes.length > 0) {
          mutation.addedNodes.forEach((node) => {
            // Ensure the node is an element (nodeType === 1) to use getAttribute
            if (
              node.nodeType === 1 &&
              node instanceof Element &&
              node.getAttribute("data-testid") === "cellInnerDiv"
            ) {
              const tweet = node.querySelector('[data-testid="tweet"]');
              if (tweet) {
                observer.observe(node);
              }
              // Here you can call handleTweets or any other function to process the node
            }
          });
        }
      });
    });

    // Assuming tweets or content are within a container with the id 'contentContainer'
    mutationObserver.observe(document, {
      childList: true, // Observe direct children additions/removals
      subtree: true, // Observe all descendent additions/removals
    });
  },
});
