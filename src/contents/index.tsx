import { useEffect, useState } from "react";
import { sendToBackground } from "@plasmohq/messaging";
import { useDebounce } from "@uidotdev/usehooks";
import { handleMessage } from "~contents/event-handlers";
import {
  convertKStringToNumber,
  throttle,
  waitForElementInsideParent,
} from "~contents/utils";
import { tweetSchema } from "~shared/tweets";
import cssText from "data-text:~styles.css";
import type { PlasmoCSConfig, PlasmoGetInlineAnchor } from "plasmo";
import { z } from "zod";

export const config: PlasmoCSConfig = {
  matches: ["https://twitter.com/*"],
};

export const getInlineAnchor: PlasmoGetInlineAnchor = () => ({
  element: document.querySelector("#wrapper"),
  insertPosition: "beforebegin",
});

// Use this to optimize unmount lookups
export const getShadowHostId = () => "plasmo-inline-example-unique-idsss";

export const getStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

const parseTweetElement = async (tweetElement: Element) => {
  const regex = new RegExp("UserAvatar-Container-.*");
  const allElements = Array.from(
    tweetElement.querySelectorAll("[data-testid]"),
  );
  const matchedElement = allElements.find((el) =>
    regex.test(el.getAttribute("data-testid") || ""),
  );
  if (matchedElement) {
    await waitForElementInsideParent(matchedElement, "img");
  }

  const avatarUrl = matchedElement?.querySelector("img")?.src;
  const username = tweetElement
    .querySelector('[data-testid="User-Name"] a')
    ?.getAttribute("href")
    ?.replace("/", "");
  const displayName = tweetElement.querySelector(
    '[data-testid="User-Name"] div[dir="ltr"]',
  )?.textContent;
  const timestamp = tweetElement.querySelector("time")?.dateTime;
  const content = tweetElement.querySelector(
    '[data-testid="tweetText"]',
  )?.textContent;
  const interactionsElement = tweetElement.querySelector('div[role="group"]');

  const replies = parseInt(
    tweetElement.querySelector('[data-testid="reply"]')?.textContent || "0",
  );
  const likes = parseInt(
    tweetElement.querySelector('[data-testid="like"]')?.textContent || "0",
  );
  const retweets = parseInt(
    tweetElement.querySelector('[data-testid="retweet"]')?.textContent || "0",
  );
  const bookmarks = parseInt(
    tweetElement.querySelector('[data-testid="bookmark"]')?.textContent || "0",
  );

  const viewsAsString = interactionsElement?.querySelectorAll(
    '[data-testid="app-text-transition-container"]',
  )?.[3]?.textContent;
  const views = viewsAsString ? convertKStringToNumber(viewsAsString) : 0;

  const verified = Boolean(
    tweetElement.querySelector('[data-testid="icon-verified"]'),
  );

  // Extracting social context to determine likedBy and repostedBy
  const socialContextElement = tweetElement.querySelector(
    '[data-testid="socialContext"]',
  );
  const socialContextText = socialContextElement?.textContent || "";
  let likedByDisplayName = null;
  let likedByUsername = null;
  let repostedByDisplayName = null;
  let repostedByHandle = null;

  // Distinguishing between liked and reposted based on the text content
  if (socialContextText.includes("liked")) {
    likedByDisplayName = socialContextText.replace(" liked", "");
    likedByUsername = tweetElement
      ?.querySelector("a")
      ?.getAttribute("href")
      ?.replace("/", "");
  } else if (socialContextText.includes("reposted")) {
    repostedByDisplayName = socialContextText.replace(" reposted", "");
    repostedByHandle = tweetElement
      ?.querySelector("a")
      ?.getAttribute("href")
      ?.replace("/", "");
  }

  // await new Promise((resolve) => setTimeout(resolve, 1000))

  const tweetPhotosElements = tweetElement.querySelectorAll(
    '[data-testid="tweetPhoto"]',
  );
  const mediaElements = [];
  for (const [index, tweetPhotoElement] of Array.from(
    tweetPhotosElements,
  ).entries()) {
    const mediaElement = await Promise.race([
      waitForElementInsideParent(tweetPhotoElement, "img"),
      waitForElementInsideParent(tweetPhotoElement, "video"),
    ]).catch((error) => {
      console.error("Error waiting for media element", error);
      console.log(tweetPhotoElement, content);
      return undefined;
    });

    if (mediaElement?.tagName === "IMG") {
      const imageUrl = mediaElement?.closest("a")?.getAttribute("href");
      const imageSrc = mediaElement?.getAttribute("src");
      const imageAltText = mediaElement?.getAttribute("alt");
      mediaElements.push({
        url: imageUrl,
        alt: imageAltText,
        src: imageSrc,
        index,
        type: "photo",
      });
    }

    if (mediaElement?.tagName === "VIDEO") {
      const videoThumbnail = mediaElement?.getAttribute("poster");

      // Getting the source URL from the video element directly
      const videoUrl = mediaElement?.getAttribute("src");
      const videoSrc = mediaElement
        ?.querySelector("source")
        ?.getAttribute("src");
      mediaElements.push({
        src: videoSrc || videoUrl,
        thumbnail: videoThumbnail,
        index,
        type: "video",
      });
    }
  }

  const clickableLinks = tweetElement.querySelectorAll('div[role="link"]');
  let companyImage;
  let quoteTweet;
  if (clickableLinks?.[0]?.querySelector('img[draggable="false"]')) {
    companyImage = (
      clickableLinks[0].querySelector(
        'img[draggable="false"]',
      ) as HTMLImageElement
    ).src;
  } else if (
    clickableLinks?.[0] &&
    !clickableLinks[0]
      .getAttribute("data-testid")
      ?.includes("tweet-text-show-more-link")
  ) {
    // It's a quoted tweet... Let's parse everything again
    // There are no interactions though
    const quotedTweetElement = clickableLinks[0];
    await waitForElementInsideParent(quotedTweetElement, "img").catch(
      (error) => {
        console.error(
          "Error waiting for quoted tweet avatar",
          error,
          quotedTweetElement,
        );
      },
    );
    const avatarUrl = quotedTweetElement.querySelector("img")?.src;
    const usernameSpans = quotedTweetElement.querySelectorAll(
      '[data-testid="User-Name"] span',
    );
    const username = usernameSpans[usernameSpans.length - 2]?.textContent;
    const displayName = quotedTweetElement.querySelector(
      '[data-testid="User-Name"] div[dir="ltr"]',
    )?.textContent;
    const timestamp = quotedTweetElement.querySelector("time")?.dateTime;
    const content = quotedTweetElement.querySelector(
      '[data-testid="tweetText"]',
    )?.textContent;
    const verified = Boolean(
      quotedTweetElement.querySelector('[data-testid="icon-verified"]'),
    );
    const quotedTweetPhotosElements = quotedTweetElement.querySelectorAll(
      '[data-testid="tweetPhoto"]',
    );
    const quoteTweetMediaElements = [];
    for (const [index, tweetPhotoElement] of Array.from(
      quotedTweetPhotosElements,
    ).entries()) {
      const mediaElement = await Promise.race([
        waitForElementInsideParent(tweetPhotoElement, "img"),
        waitForElementInsideParent(tweetPhotoElement, "video"),
      ]);

      if (mediaElement?.tagName === "IMG") {
        const imageUrl = mediaElement?.closest("a")?.getAttribute("href");
        const imageSrc = mediaElement?.getAttribute("src");
        const imageAltText = mediaElement?.getAttribute("alt");
        quoteTweetMediaElements.push({
          url: imageUrl,
          alt: imageAltText,
          src: imageSrc,
          index,
          type: "photo",
        });
      }
      if (mediaElement?.tagName === "VIDEO") {
        const videoThumbnail = mediaElement?.getAttribute("poster");

        // Getting the source URL from the video element directly
        const videoUrl = mediaElement?.getAttribute("src");
        const videoSrc = mediaElement
          ?.querySelector("source")
          ?.getAttribute("src");
        quoteTweetMediaElements.push({
          src: videoSrc || videoUrl,
          thumbnail: videoThumbnail,
          index,
          type: "video",
        });
      }
    }
    quoteTweet = {
      avatarUrl,
      username,
      displayName,
      timestamp,
      content,
      mediaElements: quoteTweetMediaElements,
      verified,
    };
  }

  const cardWrapper = tweetElement.querySelector(
    '[data-testid="card.wrapper"]',
  );
  let embeddedLink;
  if (cardWrapper && !cardWrapper.querySelector('[data-testid="cardPoll"]')) {
    const smallMedia = cardWrapper.querySelector(
      '[data-testid="card.layoutSmall.media"]',
    );
    if (smallMedia) {
      const thumbnailEl = await waitForElementInsideParent(
        cardWrapper,
        "img",
      ).catch((error) => {
        console.error("Error waiting for thumbnail", error, cardWrapper);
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
        href: cardWrapper.querySelector("a")?.getAttribute("href"),
        thumbnail,
        domain,
        title,
        description,
        type: "embed",
      };
    } else {
      await waitForElementInsideParent(cardWrapper, "img").catch((error) => {
        console.error("Error waiting for thumbnailsdsss", error, cardWrapper);
      });
      const href = cardWrapper.querySelector("a")?.getAttribute("href");
      const thumbnail = cardWrapper.querySelector("img")?.getAttribute("src");
      const caption = cardWrapper.querySelector("span")?.textContent;

      embeddedLink = {
        href,
        thumbnail,
        caption,
      };
    }
  }

  const href = tweetElement
    .querySelector("a > time")
    ?.parentElement?.getAttribute("href");
  const tweetId = href?.split("/")?.pop();

  const allSpansInsideTweet = tweetElement.querySelectorAll(
    'div[dir="ltr"] > span',
  );
  const textContents = Array.from(allSpansInsideTweet).map(
    (span) => span.textContent,
  );

  //const isAd = textContents.some((text) => text?.toLowerCase().includes("ad"));
  const isAd = !timestamp;

  return {
    href,
    tweetId,
    avatarUrl,
    username,
    displayName,
    timestamp,
    content,
    interactions: {
      replies,
      likes,
      bookmarks,
      views,
      retweets,
    },
    verified,
    mediaElements,
    likedBy: likedByUsername
      ? { displayName: likedByDisplayName, username: likedByUsername }
      : undefined,
    repostedBy: repostedByHandle
      ? { displayName: repostedByDisplayName, username: repostedByHandle }
      : undefined,
    socialContext: socialContextText,
    isLongTweet: Boolean(
      tweetElement.querySelector('[data-testid="tweet-text-show-more-link"]'),
    ),
    quoteTweet,
    companyImage,
    embeddedLink,
    isAd,
  };
};

// Function to handle the extraction of tweets from the page
async function handleTweet(tweetNode: Element) {
  // Loop through each tweet element and log its content
  const tweetData = await parseTweetElement(tweetNode);
  if (tweetData.isAd) {
    return;
  }
  try {
    // Validate the data
    const tweet = tweetSchema.parse(tweetData);
    if (!window.location.href.includes("status")) {
      await sendToBackground({ name: "upsertTweet", body: tweet });
    }
    console.log("Tweet saved", tweet);
  } catch (error) {
    console.log(error);
    if (error instanceof z.ZodError && error.errors.length < 4) {
      console.error("Validation failed", error, tweetData);
    }
  }
}

// Step 2: Setup Intersection Observer
function setupIntersectionObserver() {
  const observer = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach(async (entry) => {
        if (entry.isIntersecting && entry.intersectionRatio === 1) {
          // Element is in the viewport, process it
          await handleTweet(entry.target);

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
      if (mutation.addedNodes && mutation.addedNodes.length > 0) {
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
}

// Call this function to start the whole process
setupIntersectionObserver();

chrome.runtime.onMessage.addListener(handleMessage);

function getHtmlBackgroundColor() {
  const html = document.documentElement; // Access the <html> element
  const style = window.getComputedStyle(html); // Get the computed style of the element
  return style.backgroundColor; // Extract the background color property
}

const PlasmoOverlay = () => {
  const [nameFilter, setNameFilter] = useState("");
  const [hasMedia, setHasMedia] = useState(false);
  const debouncedNameFilter = useDebounce(nameFilter, 500);

  useEffect(() => {
    void sendToBackground({
      name: "search",
      body: {
        nameFilter: nameFilter,
        hasMedia,
      },
    });
  }, [debouncedNameFilter, hasMedia]);

  const [backgroundColor, setBackgroundColor] = useState("");

  useEffect(() => {
    const checkColorChange = () => {
      const currentColor = getHtmlBackgroundColor();
      if (backgroundColor !== currentColor) {
        setBackgroundColor(currentColor);
      }
    };

    // Check every 1000 milliseconds (1 second)
    const intervalId = setInterval(checkColorChange, 1000);

    // Cleanup the interval on component unmount
    return () => clearInterval(intervalId);
  }, [backgroundColor]);

  return (
    <div
      className="border-gray w-full space-y-2 border-b bg-slate-200 p-4 !text-white dark:bg-black"
      style={{ borderColor: backgroundColor + " !important" }}
    >
      Current Background Color: {backgroundColor}
      <div className="relative flex items-start">
        <div className="flex h-6 items-center">
          <input
            id="has-media"
            aria-describedby="has-media-description"
            name="has-media"
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600"
            checked={hasMedia}
            onChange={(event) => setHasMedia(event.target.checked)}
          />
        </div>
        <div className="ml-3 text-sm leading-6">
          <label htmlFor="has-media" className="font-medium">
            Has Media
          </label>
        </div>
      </div>
      <div className="relative flex items-start">
        <div className="flex h-6 items-center">
          <input
            id="has-media"
            aria-describedby="has-media-description"
            name="has-media"
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600"
            checked={hasMedia}
            onChange={(event) => setHasMedia(event.target.checked)}
          />
        </div>
        <div className="ml-3 text-sm leading-6">
          <label htmlFor="has-media" className="font-medium">
            Text Only
          </label>
        </div>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium leading-6">
          Handle / Display Name
        </label>
        <div className="mt-2">
          <input
            type="email"
            name="email"
            id="email"
            className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
            placeholder="you@example.com"
            onChange={(event) => setNameFilter(event.target.value)}
            value={nameFilter}
          />
        </div>
      </div>
    </div>
  );
};

export default PlasmoOverlay;
