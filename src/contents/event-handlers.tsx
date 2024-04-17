import { db } from "~background";
import {
  getAvatar,
  getBase,
  getBody,
  getInteractionsSection,
  getLoadingElement,
  getPhoto,
  getTweetElement,
  getUserName,
} from "~contents/dom-elements";
import {
  applyClassesFromSourceToDestination,
  onMouseEnter,
  onMouseLeave,
  waitForElementInsideParent,
} from "~contents/utils";
import { tweetSchema } from "~shared/tweets";
import { z } from "zod";

export const handleMessage: Parameters<
  typeof chrome.runtime.onMessage.addListener
>[0] = (message, sender, sendResponse) => {
  const doWork = async () => {
    const body = z
      .object({
        type: z.enum([
          "fetched-relevant-tweets",
          "navigated-to-search",
          "loading",
          "retrieve-tweets",
          "show-custom-ui",
        ]),
        relevantTweets: z.array(tweetSchema).optional(),
      })
      .parse(message);

    const hideContentSection = () => {
      const divs = document.querySelectorAll(
        'div[data-testid="primaryColumn"] > * > div',
      );
      const contentSection = Array.from(divs).at(2) as HTMLDivElement;
      contentSection.style.display = "none";
      return contentSection;
    };
    const clearSearchResults = () => {
      // Nuke existing search results
      document
        .querySelectorAll(".search-result-tweet")
        .forEach((el) => el.remove());
    };
    if (body.type === "retrieve-tweets") {
      const tweets = await db.tweets.toArray();
      // Calculate size in bytes, and console log it
      console.log(JSON.stringify(tweets));
      sendResponse(tweets);
    }
    if (body.type === "show-custom-ui") {
      const hiddenSection = hideContentSection();
      // Create wrapper div for our custom stuff
      const wrapperDiv = document.createElement("div");
      wrapperDiv.id = "wrapper";
      const wrapperSection = document.createElement("div");
      wrapperSection.id = "wrapper-section";
      wrapperDiv.appendChild(wrapperSection);
      hiddenSection.parentElement.appendChild(wrapperDiv);
    }
    if (body.type === "loading") {
      clearSearchResults();

      document
        .querySelector("#wrapper-section")
        .appendChild(await getLoadingElement());
      sendResponse("Loading...");
    }
    if (body.type === "fetched-relevant-tweets") {
      // Nuke the loading spinner, if present
      const tweetTemplate = await getTweetElement();
      console.log(tweetTemplate, "TWEET ELEMENT");
      const searchResultElements: Node[] = [];
      for (const tweet of body.relevantTweets) {
        // Create a div
        const tweetElement = getBase(tweetTemplate);
        function onMouseEnter(event: MouseEvent) {
          (event.target as HTMLElement).style.backgroundColor =
            "rgba(255, 255, 255, 0.03)"; // Change the background color
        }

        function onMouseLeave(event: MouseEvent) {
          (event.target as HTMLElement).style.backgroundColor = "";
        }
        tweetElement.addEventListener("mouseenter", onMouseEnter);
        tweetElement.addEventListener("mouseleave", onMouseLeave);
        const anchor = document.createElement("a");
        anchor.href = `https://twitter.com/${tweet.username}/status/${tweet.tweetId}`;
        anchor.setAttribute("style", "text-decoration: none; color: inherit;");
        anchor.classList.add("search-result-tweet");
        anchor.appendChild(tweetElement);

        tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet.avatarUrl)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
              ${getBody(tweetTemplate, tweet.content).outerHTML}
              ${(
                await Promise.all(
                  tweet.mediaElements
                    .filter((mediaElement) => mediaElement.type === "photo")
                    .splice(0, 1)
                    .map(async (media) => {
                      return (await getPhoto(media)).outerHTML;
                    }),
                )
              ).join("")}
              ${getInteractionsSection(tweetTemplate, tweet.interactions).outerHTML}
            </div>
          </div>
        `;
        searchResultElements.push(anchor);
      }
      document
        .querySelector("#wrapper-section")
        .replaceChildren(...searchResultElements);

      sendResponse("Fetched!");
    }

    if (body.type === "navigated-to-search") {
      // Inject new tab
      const tabsContainer = await waitForElementInsideParent(
        document.body,
        '[data-testid="ScrollSnap-List"]',
      );
      const tabs = tabsContainer.querySelectorAll('[role="presentation"]');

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
        const newTab = template.cloneNode(true) as Element;
        newTab.addEventListener("mouseenter", onMouseEnter);
        newTab.addEventListener("mouseleave", onMouseLeave);
        newTab.querySelector("span").textContent = text;

        // Add click event listener to intercept click events on the tab
        if (text === "Seen") {
          newTab.id = "seen-tab";
          newTab.addEventListener("click", async (event) => {
            event.preventDefault(); // Prevent navigation
            event.stopPropagation(); // Prevent the event from bubbling up

            // Construct new URL based on the current one
            const url = new URL(window.location.toString());

            // Set or update the query parameter
            url.searchParams.set("f", "seen");

            // Use history.pushState to change the URL without reloading the page
            history.pushState({}, "", url);

            newTab.replaceWith(createTab("Seen", activeTabTemplate as Element));
          });
        }

        return newTab;
      };

      if (tabs.length === 5) {
        const newTab = createTab(
          "Seen",
          (window.location.search.includes("f=seen")
            ? activeTabTemplate
            : inactiveTabTemplate) as Element,
        );
        tabsContainer?.appendChild(newTab);
      }

      if (window.location.search.includes("f=seen")) {
        const hijackClick = (event: MouseEvent) => {
          event.preventDefault();

          // Assert the type of event.currentTarget as HTMLAnchorElement
          const div = event.currentTarget as HTMLDivElement;

          // Navigate to the URL specified in the href attribute
          const href = div.querySelector("a").href; // You can use .href directly since we're sure it's an HTMLAnchorElement

          if (href) {
            window.location.href = href;
          }
        };

        activeTab.addEventListener("click", hijackClick);

        //// Apply inactive styles on active tab
        applyClassesFromSourceToDestination(
          inactiveTabTemplate as Element,
          activeTab as Element,
        );

        // We have to prevent the onClick from firing on all inactive tabs to force a refresh. It needs to follow the `href`.
        // We can do this by adding a click event listener to all inactive tabs and prevent the default behavior.
        // This will allow the browser to navigate to the new URL.
        tabsContainer
          .querySelectorAll('div[role="presentation"] a[aria-selected="false"]')
          .forEach((tab) => {
            tab.addEventListener("click", () => {
              document
                .querySelector("#seen-tab")
                .replaceWith(createTab("Seen", inactiveTabTemplate as Element));
              activeTab.removeEventListener("click", hijackClick);
              // Mark the seen button as inactive
              // event.preventDefault();
              //
              // // Assert the type of event.currentTarget as HTMLAnchorElement
              // const anchor = event.currentTarget as HTMLAnchorElement;
              //
              // // Navigate to the URL specified in the href attribute
              // const href = anchor.href; // You can use .href directly since we're sure it's an HTMLAnchorElement
              //
              // if (href) {
              //   window.location.href = href;
              // }
            });
          });

        sendResponse("Seen tab is active");
      } else {
        const tweetsToDelete = document.querySelectorAll(
          ".search-result-tweet",
        );

        // Delete ours
        tweetsToDelete.forEach((val) => val.remove());
        // Unhide Twitter's real content section
        const elementToUnhide = document.querySelector(
          'div[data-testid="primaryColumn"] section[aria-labelledby]',
        ) as HTMLDivElement;
        if (elementToUnhide) {
          elementToUnhide.style.display = "block";
        }
      }
    }
  };

  void doWork();

  // Indicates that you will call sendResponse asynchronously.
  return true;
};
