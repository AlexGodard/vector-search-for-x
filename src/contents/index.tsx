import { useEffect, useRef, useState } from "react";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { useDebounce } from "@uidotdev/usehooks";
import { ThemeProvider } from "~components/theme-provider";
import { Checkbox } from "~components/ui/checkbox";

import "~contents/templates/tweet-without-photo";
import "~contents/templates/tweet-with-photo";
import "~contents/capture-tweets";
import "~styles.css";

import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~components/ui/accordion";
import { Input } from "~components/ui/input";
import { DebugDialog } from "~contents/debug-dialog";
import {
  getAvatar,
  getBase,
  getBody,
  getBodyWithPhoto,
  getInteractionsSection,
  getLoadingElement,
  getTweetWithoutPhotoElement,
  getUserName,
} from "~contents/dom-elements";
import { SettingsDialog } from "~contents/settings-dialog";
import useUrl from "~hooks/use-location";
import type { Tweet } from "~shared/tweets";
import { storage } from "~storage";
import { cn } from "~utils";
import { cx } from "class-variance-authority";
import cssText from "data-text:~styles.css";
import type {
  PlasmoCSConfig,
  PlasmoGetRootContainer,
  PlasmoGetShadowHostId,
} from "plasmo";
import qs from "qs";

export const config: PlasmoCSConfig = {
  matches: ["https://twitter.com/*"],
};

export const getRootContainer: PlasmoGetRootContainer = () =>
  new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      console.log("Checking for container...");
      const rootContainerParent = document.querySelector(
        `div[data-testid='primaryColumn'] > div`,
      );
      if (
        rootContainerParent &&
        window.location.pathname === "/search" &&
        (!window.location.search.includes("&f=") ||
          window.location.search.includes("&f=top"))
      ) {
        console.log("Checking for container... found it");
        clearInterval(checkInterval);
        const rootContainer = document.createElement("div");
        rootContainer.style.width = "100%";
        const allNodes = rootContainerParent.childNodes;
        console.log(allNodes[0], allNodes[1], rootContainer, allNodes[2]);
        const children = [
          allNodes[0],
          allNodes[1],
          rootContainer,
          allNodes[2],
        ].filter(Boolean);
        rootContainerParent.replaceChildren(...children);
        rootContainer.appendChild(getStyle());
        resolve(rootContainer);
      }
    }, 137);
  });

export const getShadowHostId: PlasmoGetShadowHostId = () => "plasmo-overlayaa";

export const getStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

const PlasmoOverlay = () => {
  const [opened, setOpened] = useState(false);
  const ref = useRef();

  const [loaded, setLoaded] = useStorage<boolean | undefined>({
    key: "loaded",
    instance: storage,
  });

  const client = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: ["meta"],
    queryFn: () => sendToBackground({ name: "meta" }),
  });

  useEffect(() => {
    setLoaded(true);

    sendToBackground({
      name: "meta",
    });
  }, []);

  const [contentFilter, setContentFilter] = useStorage<
    "has-media" | "text-only" | undefined
  >({ key: "content-filter", instance: storage });

  const [nameFilter, setNameFilter] = useState("");
  const [followingFilter, setFollowingFilter] = useState<boolean>(false);
  const debouncedNameFilter = useDebounce(nameFilter, 500);
  const [url, setUrl] = useState<string>(window.location.href);
  const isOnTopTab =
    url.includes("/search?") &&
    (!url.includes("&f=") || url.includes("&f=top"));
  const query = qs.parse(new URL(url).search, {
    ignoreQueryPrefix: true,
    strictNullHandling: true,
  });

  useEffect(() => {
    if (!isOnTopTab) {
      setOpened(false);
    }
  }, [isOnTopTab]);

  const loadingElement = useQuery({
    queryKey: ["elements"],
    queryFn: () => {
      return getLoadingElement();
    },
  });

  const q = query?.q;

  console.log([
    "search",
    debouncedNameFilter,
    contentFilter,
    followingFilter,
    url,
    q,
  ]);
  const searchQuery = useQuery({
    queryKey: [
      "search",
      debouncedNameFilter,
      contentFilter,
      followingFilter,
      q,
    ],
    queryFn: () => {
      return sendToBackground({
        name: "search",
        body: {
          q,
          nameFilter: debouncedNameFilter,
          contentFilter,
          followingFilter,
        },
      });
    },
    staleTime: 0,
    enabled: opened,
  });

  const [searchResults, setSearchResults] = useState<
    { tweet: Tweet; element: HTMLElement }[] | undefined
  >(undefined);

  useEffect(() => {
    const section = [
      ...document.querySelectorAll(
        'div[data-testid="primaryColumn"] > div > div',
      ),
    ].pop() as HTMLElement;

    // Add transition styles
    section.style.transition = "opacity 1s";

    if (opened) {
      setTimeout(() => {
        section.style.visibility = "hidden";
        section.style.height = "0px";
      }, 1000);

      section.style.overflow = "hidden";
      section.style.opacity = "0";
    } else {
      section.style.visibility = "visible";
      section.style.height = "auto";
      section.style.overflow = "auto";
      section.style.opacity = "1";

      // invalidate all queries
      void client.invalidateQueries();
      setSearchResults([]);
    }
  }, [opened, ref]);

  useEffect(() => {
    const work = async () => {
      if (searchQuery.data) {
        // Nuke the loading spinner, if present
        const searchResultElements = [];
        const tweetTemplate = await getTweetWithoutPhotoElement();
        for (const tweet of searchQuery.data as Tweet[]) {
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

          tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet.avatarUrl)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
              ${
                (tweet.mediaElements.length > 0
                  ? await getBodyWithPhoto(
                      tweet.content,
                      tweet.mediaElements.find(
                        (mediaElement) =>
                          mediaElement.type === "photo" &&
                          !mediaElement.src.includes("blob"),
                      ).src,
                    )
                  : await getBody(tweet.content)
                ).outerHTML
              }
              ${getInteractionsSection(tweetTemplate, tweet.interactions).outerHTML}
            </div>
          </div>
        `;
          searchResultElements.push({
            element: tweetElement,
            tweet,
          });
        }
        setSearchResults(searchResultElements);
      }
    };

    void work();
  }, [searchQuery.data]);

  // Set up chrome event listener
  // chrome.runtime.onMessage.addListener(handleMessage);
  useEffect(() => {
    function handleMessage(request, sender, sendResponse) {
      console.log("Message received:", request);
      if (request.type === "url-changed") {
        setUrl(request.url);
      }
      // You can conditionally send a response back
      sendResponse({ status: "Message received" });
    }
    console.log("Added message listener");

    // Add message listener
    chrome.runtime.onMessage.addListener(handleMessage);

    // Clean up
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, []); // Empty dependency array ensures this effect runs only once

  console.log(searchQuery.fetchStatus, searchQuery.status);

  return (
    <ThemeProvider>
      <div
        className={cx(
          "w-full overflow-hidden transition-[height]",
          isOnTopTab && !opened && "h-[60px]",
          !isOnTopTab && "h-0",
        )}
      >
        <div className={cn("z-0 w-full")}>
          <Accordion
            type="single"
            collapsible
            value={opened ? "item-1" : ""}
            onValueChange={(value) => {
              console.log(value);
              setOpened(!!value);
            }}
          >
            <AccordionItem value="item-1">
              <AccordionTrigger className="border-b px-4 text-xl font-semibold">
                Vector Search
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <div ref={ref} className="divide-y">
                  <div className="p-4">
                    <div className="flex w-full justify-between space-x-4">
                      <Input
                        type="handle"
                        id="handle"
                        className="w-96"
                        placeholder="Filter by handle / username..."
                        onChange={(event) => setNameFilter(event.target.value)}
                        value={nameFilter}
                      />
                      <SettingsDialog />
                      <DebugDialog />
                    </div>
                    <div className="flex space-x-4 py-4">
                      <div className="items-top flex space-x-2">
                        <Checkbox
                          id="has-media"
                          checked={contentFilter === "has-media"}
                          onCheckedChange={(checked) =>
                            setContentFilter(checked ? "has-media" : undefined)
                          }
                        />
                        <div className="grid gap-1.5 leading-none">
                          <label
                            htmlFor="has-media"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            Has Media
                          </label>
                        </div>
                      </div>
                      <div className="items-top flex space-x-2">
                        <Checkbox
                          id="text-only"
                          checked={contentFilter === "text-only"}
                          onCheckedChange={(checked) =>
                            setContentFilter(checked ? "text-only" : undefined)
                          }
                        />
                        <div className="grid gap-1.5 leading-none">
                          <label
                            htmlFor="text-only"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            Text Only
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs">
                      <div>
                        {isPending
                          ? "Loading post counts..."
                          : data.count.toLocaleString() + " posts"}
                      </div>
                    </div>
                  </div>
                  <div id="wrapper" className="z-10 w-full">
                    {searchQuery.isFetching && loadingElement.isSuccess ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: loadingElement.data.outerHTML,
                        }}
                      ></div>
                    ) : null}
                    {searchQuery.isError ? (
                      <div className="flex h-36 w-full flex-col items-center justify-center">
                        <MagnifyingGlassIcon className="h-16 w-16 text-gray-400" />
                        <h3 className="mt-2 text-xl font-semibold">
                          Error fetching tweets.
                        </h3>
                      </div>
                    ) : null}
                    {searchQuery.isSuccess &&
                    !searchQuery.isFetching &&
                    searchQuery.data?.length === 0 ? (
                      <div className="flex h-36 w-full flex-col items-center justify-center">
                        <MagnifyingGlassIcon className="h-16 w-16 text-gray-400" />
                        <h3 className="mt-2 text-xl font-semibold">
                          No results.
                        </h3>
                      </div>
                    ) : null}
                    {!searchQuery.isFetching &&
                      searchResults &&
                      searchResults.map((searchResult, i) => {
                        return (
                          <a
                            href={searchResult.tweet.href}
                            key={i}
                            id={`search-result-${i}`}
                          >
                            <div
                              dangerouslySetInnerHTML={{
                                __html: searchResult.element.outerHTML,
                              }}
                            ></div>
                          </a>
                        );
                      })}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </ThemeProvider>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <PlasmoOverlay />
    </QueryClientProvider>
  );
};

export default App;
