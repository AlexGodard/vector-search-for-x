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

import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~components/ui/accordion";
import { Button } from "~components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~components/ui/dialog";
import { Input } from "~components/ui/input";
import {
  getAvatar,
  getBase,
  getBody,
  getBodyWithPhoto,
  getGoldVerifiedBadge,
  getInteractionsSection,
  getLoadingElement,
  getPhotoElement,
  getTweetWithoutPhotoElement,
  getTweetWithPhotoElement,
  getUserName,
  getVerifiedBadge,
} from "~contents/dom-elements";
import { SettingsDialog } from "~contents/settings-dialog";
import useUrl from "~hooks/use-location";
import { storage } from "~storage";
import { cn } from "~utils";
import { data } from "autoprefixer";
import cssText from "data-text:~styles.css";
import type {
  PlasmoCSConfig,
  PlasmoGetInlineAnchor,
  PlasmoGetRootContainer,
} from "plasmo";

export const config: PlasmoCSConfig = {
  matches: ["https://twitter.com/search?q*"],
};

export const getRootContainer: PlasmoGetRootContainer = () =>
  new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      const rootContainerParent = document.querySelector(
        `div[data-testid='primaryColumn'] > div`,
      );
      if (rootContainerParent) {
        clearInterval(checkInterval);
        const rootContainer = document.createElement("div");
        rootContainer.style.width = "100%";
        const allNodes = rootContainerParent.childNodes;
        rootContainerParent.replaceChildren(
          allNodes[0],
          allNodes[1],
          rootContainer,
          allNodes[2],
        );
        rootContainer.appendChild(getStyle());
        resolve(rootContainer);
      }
    }, 137);
  });

// export const getInlineAnchor: PlasmoGetInlineAnchor = () => ({
//   element: document.querySelector("#wrapper"),
//   insertPosition: "beforebegin",
// });

export const getStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

const queryClient = new QueryClient();

const PlasmoOverlay = () => {
  const [opened, setOpened] = useState(false);
  const ref = useRef();
  const url = useUrl();

  console.log(url);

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

  const loadingElement = useQuery({
    queryKey: ["elements"],
    queryFn: () => {
      return getLoadingElement();
    },
  });

  const searchQuery = useQuery({
    queryKey: ["search", debouncedNameFilter, contentFilter, followingFilter],
    queryFn: () =>
      sendToBackground({
        name: "search",
        body: {
          nameFilter: debouncedNameFilter,
          contentFilter,
          followingFilter,
        },
      }),
    enabled: opened,
  });

  const [searchResults, setSearchResults] = useState<HTMLAnchorElement[]>([]);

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
        const searchResultElements: Node[] = [];
        const tweetTemplate = await getTweetWithoutPhotoElement();
        for (const tweet of searchQuery.data) {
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
          // const anchor = document.createElement("a");
          // anchor.href = `https://twitter.com/${tweet.username}/status/${tweet.tweetId}`;
          // anchor.setAttribute(
          //   "style",
          //   "text-decoration: none; color: inherit;",
          // );
          // anchor.classList.add("search-result-tweet");
          // anchor.appendChild(tweetElement);
          console.log("Appending shit to anchor");

          tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet.avatarUrl)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
              ${(tweet.mediaElements.length > 0 ? await getBodyWithPhoto(tweet.content, tweet.mediaElements[0].src) : await getBody(tweet.content)).outerHTML}
              ${getInteractionsSection(tweetTemplate, tweet.interactions).outerHTML}
            </div>
          </div>
        `;
          searchResultElements.push(tweetElement);
        }
        setSearchResults(searchResultElements as HTMLAnchorElement[]);
      }
    };

    void work();
  }, [searchQuery.fetchStatus]);

  console.log(searchQuery, searchResults);
  return (
    <ThemeProvider>
      <div className="w-full">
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
                    {searchQuery.isError ? "Error fetching tweets" : null}
                    {searchQuery.isSuccess && searchQuery.data?.length === 0
                      ? "No tweets found"
                      : null}
                    {!searchQuery.isFetching &&
                      searchResults.map((searchResult, i) => {
                        return (
                          <div
                            key={i}
                            id={`search-result-${i}`}
                            dangerouslySetInnerHTML={{
                              __html: searchResult.outerHTML,
                            }}
                          ></div>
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
