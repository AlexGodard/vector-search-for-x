import { success } from "@manypkg/cli/dist/declarations/src/logger";
import { Storage } from "@plasmohq/storage";
import type { PlasmoCSConfig } from "plasmo";
import { z } from "zod";

export const config: PlasmoCSConfig = {
  matches: ["https://twitter.com/*"],
};

const tweetSchema = z
  .object({
    href: z.string(),
    tweetId: z.string(),
    avatarUrl: z.string().url(),
    username: z.string(),
    displayName: z.string(),
    verified: z.boolean(),
    timestamp: z.string(),
    // It may just be a photo or a video, so it's optional
    content: z.string().optional(),
    interactions: z.object({
      replies: z.number().nonnegative(),
      likes: z.number().nonnegative(),
      bookmarks: z.number().nonnegative(),
      views: z.number().nonnegative(),
      retweets: z.number().nonnegative(),
    }),
    mediaElements: z.array(
      z.object({
        url: z.string().optional(),
        alt: z.string().optional(),
        src: z.string().url(),
        index: z.number(),
        type: z.enum(["photo", "video"]),
      }),
    ),
    repostedBy: z
      .object({
        displayName: z.string(),
        username: z.string(),
      })
      .optional(),
    likedBy: z
      .object({
        displayName: z.string(),
        username: z.string(),
      })
      .optional(),
    socialContext: z.string().optional(),
    isLongTweet: z.boolean(),
    quoteTweet: z
      .object({
        avatarUrl: z.string().url(),
        username: z.string(),
        displayName: z.string(),
        timestamp: z.string(),
        content: z.string(),
        mediaElements: z.array(
          z.object({
            url: z.string().optional(),
            alt: z.string().optional(),
            src: z.string().url(),
            index: z.number(),
            type: z.enum(["photo", "video"]),
          }),
        ),
        verified: z.boolean(),
      })
      .optional(),
    companyImage: z.string().url().optional(),
    embeddedLink: z
      .object({
        href: z.string().url().optional(),
        thumbnail: z.string().url(),
        caption: z.string().optional(),
        domain: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
      })
      .optional(),
    contentEmbedding: z.array(z.number()).optional(),
    isAd: z.boolean(),
  })
  .strict();

export type Tweet = z.infer<typeof tweetSchema>;

function convertKStringToNumber(str: string) {
  // Check if the string ends with 'K'
  if (str.toUpperCase().endsWith("K")) {
    // Remove the 'K' and convert the remaining string to a number
    const numberWithoutK = parseFloat(str.slice(0, -1));
    // Multiply by 1000 to convert from 'K' to the full number
    return numberWithoutK * 1000;
  }
  // If the string does not end with 'K', just convert it to a number
  return parseFloat(str);
}

const waitForElementInsideParent = (
  parentElement: Element,
  selector: string,
): Promise<Element | null> => {
  return new Promise((resolve, reject) => {
    // Check if the element is already present
    const existingElement = parentElement.querySelector(selector);
    if (existingElement) {
      resolve(existingElement);
      return;
    }

    // If not, use a MutationObserver to wait for changes
    const observer = new MutationObserver((mutations, obs) => {
      const foundElement = parentElement.querySelector(selector);
      if (foundElement) {
        resolve(foundElement);
        obs.disconnect(); // Stop observing once the element is found
      }
    });

    observer.observe(parentElement, {
      childList: true,
      subtree: true,
    });

    // Optional: Add a timeout to reject if the element doesn't appear within a certain timeframe
    setTimeout(() => {
      observer.disconnect();
      reject(
        new Error(
          "Element did not appear within expected time: " +
            selector +
            " in " +
            parentElement,
        ),
      );
    }, 3000); // 10 seconds timeout for example
  });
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
    // @ts-ignore
    companyImage = clickableLinks[0].querySelector(
      'img[draggable="false"]',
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
    await saveOrUpdateTweet(tweet); // Save the tweet to IndexedDB
  } catch (error) {
    if (error instanceof z.ZodError && error.errors.length < 4) {
      console.error("Validation failed", error, tweetData);
    }
  }

  // const tweetsById = new Map()

  // timelineResponse.data.home.home_timeline_urt.instructions[0].entries.forEach((tweet) => {
  //   tweetsById.set(tweet.sortIndex, tweet)
  // })

  // Here you can add code to store the tweet's information,
  // or send it to your background script for storage/synchronization.
}

// MutationObserver to observe changes in the page and detect when new tweets are loaded
const observer = new MutationObserver((mutations) => {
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
            handleTweet(tweet);
          }
          // Here you can call handleTweets or any other function to process the node
        }
      });
    }
  });
});

// Usage
observer.observe(document.body, {
  childList: true, // observe direct children
  subtree: true, // and lower descendants too
  attributes: false, // no need to observe attribute changes for this task
});

const storage = new Storage({
  area: "local",
  copiedKeyList: ["tweetsMap"],
});

async function saveOrUpdateTweet(tweetData: z.infer<typeof tweetSchema>) {
  const existingTweets = (await storage.get("tweetsMap")) || {};

  existingTweets[tweetData.tweetId] = tweetData;

  await storage.set("tweetsMap", existingTweets);
}

async function getTweet(tweetId: string) {
  const tweets = (await storage.get("tweetsMap")) || {};
  return tweets[tweetId] as z.infer<typeof tweetSchema>;
}

chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  const body = z
    .object({
      type: z.enum(["fetched-relevant-tweets", "navigated-to-search"]),
      relevantTweets: z
        .array(
          z.object({
            pageContent: z.string(),
            metadata: z.object({ tweetId: z.string() }),
          }),
        )
        .optional(),
    })
    .parse(message);
  if (body.type === "fetched-relevant-tweets") {
    const relevantTweets = await Promise.all(
      body.relevantTweets.map((tweet) => {
        return getTweet(tweet.metadata.tweetId);
      }),
    );
    const primaryColumn = document.querySelector(
      'div[data-testid="primaryColumn"]',
    );
    console.log("primaryColumn", primaryColumn);
    const sectionDiv = await waitForElementInsideParent(
      primaryColumn,
      "section",
    );
    console.log(
      "sectionDiv",
      sectionDiv,
      primaryColumn.querySelector("section"),
    );
    sectionDiv.innerHTML = "";
    relevantTweets.slice(0, 5).forEach((tweet) => {
      const tweetElement = document.createElement("div");
      tweetElement.innerHTML = `
        <div>
          <img src="${tweet.avatarUrl}" />
          <div>
            <a href="https://twitter.com/${tweet.username}">${tweet.displayName}</a>
            <p>${tweet.content}</p>
          </div>
        </div>
      `;
      sectionDiv.appendChild(tweetElement);
    });
  }

  if (body.type === "navigated-to-search") {
    // Inject new tab
    const tabsContainer = await waitForElementInsideParent(
      document.body,
      '[data-testid="ScrollSnap-List"]',
    );
    const tabs = tabsContainer.querySelectorAll('[role="presentation"]');

    // Function to call when the mouse enters the element
    function onMouseEnter(event: MouseEvent) {
      (event.target as HTMLElement).querySelector("a").style.backgroundColor =
        "rgba(231, 233, 234, 0.1)"; // Change the background color
      // You can add more style changes here
    }

    // Function to call when the mouse leaves the element
    function onMouseLeave(event: MouseEvent) {
      (event.target as HTMLElement).querySelector("a").style.backgroundColor =
        ""; // Reset the background color
      // Reset other styles here
    }
    const activeTab = tabsContainer.querySelector(
      'div[role="presentation"] a[aria-selected="true"]',
    ).parentElement;
    const activeTabTemplate = activeTab.cloneNode(true);
    const inactiveTab = tabsContainer.querySelector(
      'div[role="presentation"] a[aria-selected="false"]',
    ).parentElement;
    const inactiveTabTemplate = inactiveTab.cloneNode(true);

    inactiveTabTemplate.addEventListener("mouseenter", onMouseEnter);
    inactiveTabTemplate.addEventListener("mouseleave", onMouseLeave);
    activeTabTemplate.addEventListener("mouseenter", onMouseEnter);
    activeTabTemplate.addEventListener("mouseleave", onMouseLeave);

    const createTab = (text: string, template: Element) => {
      const newTab = template;
      newTab.querySelector("span").textContent = text;

      // Add click event listener to intercept click events on the tab
      newTab.addEventListener("click", (event) => {
        event.preventDefault(); // Prevent navigation
        event.stopPropagation(); // Prevent the event from bubbling up

        // Construct new URL based on the current one
        const url = new URL(window.location);

        // Set or update the query parameter
        url.searchParams.set("f", "seen");

        // Use history.pushState to change the URL without reloading the page
        history.pushState({}, "", url);

        // Here you can add any additional logic you want to execute when the tab is clicked
        console.log(`Clicked on tab: ${text}`);

        newTab.replaceWith(createTab("Seen", activeTabTemplate as Element));
      });

      return newTab;
    };

    if (tabs.length === 5) {
      const newTab = createTab("Seen", inactiveTabTemplate as Element);
      tabsContainer?.appendChild(newTab);
    }
  }

  return true;
});
