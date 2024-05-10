import { useEffect, useRef, useState } from "react";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { useDebounce } from "@uidotdev/usehooks";
import { ThemeProvider, useTheme } from "~components/theme-provider";
import { Checkbox } from "~components/ui/checkbox";

import "~contents/watch-color-scheme-changes";
import "~contents/templates/tweet-without-photo";
import "~contents/templates/tweet-with-photo";
import "~contents/capture-tweets";
import "~styles.css";

import {
  ExclamationTriangleIcon,
  GearIcon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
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
import { coreGetRootContainer, renderComponent } from "~core/core";
import { useSettings } from "~hooks/useSettings";
import type { Tweet } from "~shared/tweets";
import { storage } from "~storage";
import { cn } from "~utils";
import { cx } from "class-variance-authority";
import cssText from "data-text:~styles.css";
import type {
  PlasmoCSConfig,
  PlasmoGetShadowHostId,
  PlasmoRender,
} from "plasmo";
import qs from "qs";

import "~lib/sentry";

import { sentry } from "~lib/sentry";

export const config: PlasmoCSConfig = {
  matches: ["https://twitter.com/*"],
};

export const getRootContainer = () => coreGetRootContainer(App);
export const render: PlasmoRender<any> = async ({ createRootContainer }) =>
  renderComponent((await createRootContainer()) as HTMLElement, App);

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

  const [settings, setSettings] = useSettings();
  const [loaded, setLoaded] = useStorage({
    key: "storage",
    instance: storage,
  });
  const theme = useTheme();

  const client = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["meta"],
    queryFn: () => sendToBackground({ name: "meta" }),
  });

  useEffect(() => {
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded && !settings) {
      setSettings({
        openaiApiKey: "",
        openaiEmbeddingModel: "text-embedding-3-large",
        sendUsageStatistics: false,
        displayScores: true,
        maxNumberOfResults: 10,
        hideResultsUnder: 0.2,
      });
    }
  }, [loaded]);

  const [contentFilter, setContentFilter] = useStorage<
    "has-media" | "text-only" | undefined
  >({ key: "content-filter", instance: storage });

  const [nameFilter, setNameFilter] = useState("");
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

  const queryKey = [
    "search",
    debouncedNameFilter,
    contentFilter,
    q,
    JSON.stringify(settings),
  ];
  const searchQuery = useQuery({
    queryKey,
    queryFn: async () => {
      console.log("And I'm clearing them here!!");

      setSearchResults(undefined);
      const result = await sendToBackground({
        name: "search",
        body: {
          q,
          nameFilter: debouncedNameFilter,
          contentFilter,
          settings,
        },
      });
      if (result.error) {
        throw new Error(result.error);
      }
      return result.data;
    },
    staleTime: Infinity,
    enabled: Boolean(opened && settings.openaiApiKey),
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
      client.invalidateQueries({ queryKey: ["search"] });
    }
  }, [opened, ref]);

  useEffect(() => {
    const work = async () => {
      if (!searchQuery.isFetching && searchQuery.isSuccess) {
        // Nuke the loading spinner, if present
        const searchResultElements = [];
        const tweetTemplate = await getTweetWithoutPhotoElement();
        for (const tweet of searchQuery.data as Tweet[]) {
          // Create a div
          const tweetElement = getBase(tweetTemplate);

          const srcs = tweet.mediaElements.map((mediaElement) => {
            if (mediaElement.type === "photo") {
              return mediaElement.src;
            }
            if (mediaElement.type === "video") {
              return mediaElement.thumbnail;
            }
          });

          tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
              ${
                (srcs.length > 0
                  ? await getBodyWithPhoto(tweet.content, srcs[0])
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
        console.log("I'm setting search results!!", searchResultElements);
        setSearchResults(searchResultElements);
      }
    };

    void work();
  }, [searchQuery.isFetching, searchQuery.isSuccess, ...queryKey]);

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

    // Add message listener
    chrome.runtime.onMessage.addListener(handleMessage);

    // Clean up
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, []); // Empty dependency array ensures this effect runs only once

  console.log(
    theme.theme,
    searchQuery,
    {
      isLoading: searchQuery.isLoading,
      isFetching: searchQuery.isFetching,
      isError: searchQuery.isError,
      isSuccess: searchQuery.isSuccess,
      data: searchQuery.data,
      error: searchQuery.error,
    },
    searchResults,
  );

  if (!loaded || !settings) {
    return null;
  }

  return (
    <div
      className={cx(
        "w-full overflow-hidden transition-[height]",
        isOnTopTab && !opened && "h-[60px]",
        !isOnTopTab && "h-0",
      )}
    >
      <div className={cn("z-0 w-full")}>
        {theme.theme && (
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
              <AccordionTrigger
                className={cx("border-b px-4 text-xl font-semibold", {
                  "hover:bg-[rgba(0,0,0,0.03)]":
                    theme.theme === "rgb(255, 255, 255)",
                  "hover:bg-[rgba(255,255,255,0.03)]":
                    theme.theme === "rgb(21, 32, 43)" ||
                    theme.theme === "rgb(0, 0, 0)",
                })}
              >
                Vector Search
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <div ref={ref} className="divide-y">
                  <div className="p-4">
                    <div className="flex w-full justify-between space-x-4">
                      <button onClick={() => shit()}>Bug</button>
                      <Input
                        type="handle"
                        id="handle"
                        className="w-96"
                        placeholder="Filter by handle / username..."
                        onChange={(event) => setNameFilter(event.target.value)}
                        value={nameFilter}
                      />
                      <SettingsDialog settings={settings} />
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
                          : data.count.toLocaleString() +
                            " posts (" +
                            settings.openaiEmbeddingModel +
                            ")"}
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
                    {!settings.openaiApiKey && (
                      <div className="flex h-36 w-full flex-col items-center justify-center p-6">
                        <GearIcon className="h-16 w-16 text-gray-400" />
                        <h3 className="mt-2 text-xl font-semibold">
                          <div className="flex w-full flex-col justify-center">
                            <div>Start by setting your OpenAI API Key</div>
                            <SettingsDialog
                              label="Open Settings"
                              settings={settings}
                            />
                          </div>
                        </h3>
                      </div>
                    )}
                    {searchQuery.isError ? (
                      <div className="flex h-36 w-full flex-col items-center justify-center p-6">
                        <ExclamationTriangleIcon className="h-16 w-16 text-gray-400" />
                        <h3 className="mt-2 text-xl font-semibold">
                          {searchQuery.error.message.includes(
                            "Incorrect API key provided",
                          ) ? (
                            <div className="flex w-full flex-col justify-center">
                              <div>Please enter a valid OpenAI API Key</div>
                              <SettingsDialog
                                label="Open Settings"
                                settings={settings}
                              />
                            </div>
                          ) : (
                            "Error fetching tweets."
                          )}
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
                    <div className="bg-[rgb(0, 0, 0)] bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"></div>
                    {!searchQuery.isFetching &&
                      searchResults &&
                      searchResults.map((searchResult, i) => {
                        return (
                          <a
                            href={searchResult.tweet.href}
                            key={i}
                            id={`search-result-${i}`}
                            onClick={() => {}}
                            className="transition"
                          >
                            <div
                              className={cx("transition duration-300", {
                                "hover:bg-[rgba(0,0,0,0.03)]":
                                  theme.theme === "rgb(255, 255, 255)",
                                "hover:bg-[rgba(255,255,255,0.03)]":
                                  theme.theme === "rgb(21, 32, 43)" ||
                                  theme.theme === "rgb(0, 0, 0)",
                              })}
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
        )}
      </div>
    </div>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PlasmoOverlay />
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
