import { useEffect, useRef, useState } from "react";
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
import { useDebounce } from "@uidotdev/usehooks";
import { cx } from "class-variance-authority";
import qs from "qs";
import { ErrorBoundary } from "react-error-boundary";
import invariant from "tiny-invariant";
import type { SetRequired } from "type-fest";

import { cn } from "@acme/ui";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@acme/ui/accordion";
import { Checkbox } from "@acme/ui/checkbox";
import { Input } from "@acme/ui/input";

import useIsTopTab from "../../hooks/useIsTopTab";
import { useStorage } from "../../hooks/useStorage";
import type { Tweet } from "../../shared/tweets";
import { capturedElementsItem, settingsItem } from "../../utils/storage";
import { getTweetsRepo } from "../../utils/tweets-repo";
import {
  getAvatar,
  getBase,
  getBody,
  getBodyWithPhoto,
  getInteractionsSection,
  getUserName,
  toElement,
} from "../dom_elements.content";
import CapturedElementsChecklist from "./components/captured-elements-checklist";
import DebugDialog from "./components/debug-dialog";
import SettingsDialog from "./components/settings-dialog";
import { ThemeProvider, useTheme } from "./components/theme-provider";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

const tweetsRepo = getTweetsRepo();
export const App = () => {
  const { theme } = useTheme();
  const [opened, setOpened] = useState(false);
  const isTopTab = useIsTopTab();
  const client = useQueryClient();
  const [settings] = useStorage("settings", settingsItem);
  const [capturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );
  const ref = useRef();
  useEffect(() => {
    if (!isTopTab) {
      setOpened(false);
    }
  }, [isTopTab]);

  const [contentFilter, setContentFilter] = useState<
    "has-media" | "text-only" | undefined
  >(undefined);

  const [nameFilter, setNameFilter] = useState("");
  const debouncedNameFilter = useDebounce(nameFilter, 500);

  const query = qs.parse(window.location.search, {
    ignoreQueryPrefix: true,
    strictNullHandling: true,
  });
  const q = query.q;
  const [input, setInput] = useState<string>(q as string);
  const debouncedInput = useDebounce(input, 500);
  const queryKey = [
    "search",
    debouncedNameFilter,
    contentFilter,
    debouncedInput,
    JSON.stringify(settings),
  ];

  const [searchResults, setSearchResults] = useState<
    { tweet: SetRequired<Tweet, "content">; element: HTMLElement }[] | undefined
  >(undefined);

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  console.log(capturedElements?.data);
  const allDOMElementsCaptured = capturedElements.data
    ? Object.values(capturedElements.data).every((capturedDOMElements) =>
        Boolean(capturedDOMElements),
      )
    : false;

  const searchQuery = useQuery({
    queryKey,
    queryFn: async () => {
      setSearchResults(undefined);
      invariant(settings.data, "Settings must be defined");
      const tweets = await tweetsRepo.search({
        q: debouncedInput,
        nameFilter: debouncedNameFilter,
        contentFilter,
        settings: settings.data,
      });
      return tweets;
    },
    staleTime: Infinity,
    enabled: Boolean(
      opened &&
        settings.data?.openaiApiKey &&
        settings.data?.openaiEmbeddingModel &&
        allDOMElementsCaptured,
    ),
  });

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
      void client.invalidateQueries({ queryKey: ["search"] });
    }
  }, [opened, ref]);

  useEffect(() => {
    const work = async () => {
      if (
        !searchQuery.isFetching &&
        searchQuery.isSuccess &&
        capturedElements.data
      ) {
        // Nuke the loading spinner, if present
        const searchResultElements = [];
        const tweetTemplate = toElement(
          capturedElements.data.tweetWithoutPhotoElement,
        );
        for (const tweet of searchQuery.data) {
          // Create a div
          const tweetElement = getBase(tweetTemplate);

          const srcs = tweet.mediaElements.map((mediaElement) => {
            if (mediaElement.type === "photo") {
              return mediaElement.src;
            }
            return mediaElement.thumbnail;
          });

          invariant(
            tweetElement?.children[0]?.children[0]?.children[0]?.children[0],
            "No avatar found",
          );

          tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
              ${
                (srcs[0]
                  ? await getBodyWithPhoto(tweet, srcs[0])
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
  }, [searchQuery.isFetching, searchQuery.isSuccess, ...queryKey]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      const inputElement = document.querySelector(
        'input[data-testid="SearchBox_Search_Input"]',
      );
      const handleInputChange = (event: Event) => {
        const target = event.target as HTMLInputElement;
        setInput(target.value);
        // Additional actions based on input
      };

      invariant(inputElement, "Input element not found");

      (inputElement as HTMLInputElement).addEventListener(
        "input",
        handleInputChange,
      );
      clearInterval(intervalId);

      return () => {
        (inputElement as HTMLInputElement).removeEventListener(
          "input",
          handleInputChange,
        );
      };
    }, 100);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      const inputElement = document.querySelector(
        'div[data-testid="ScrollSnap-List"]',
      );
      const handleInputChange = (event: Event) => {
        const target = event.target as HTMLInputElement;
        setInput(target.value);
        // Additional actions based on input
      };

      invariant(inputElement, "Input element not found");

      (inputElement as HTMLInputElement).addEventListener(
        "input",
        handleInputChange,
      );
      clearInterval(intervalId);

      return () => {
        (inputElement as HTMLInputElement).removeEventListener(
          "input",
          handleInputChange,
        );
      };
    }, 100);

    return () => clearInterval(intervalId);
  }, []);

  console.log(
    theme,
    capturedElements.data,
    import.meta.env,
    searchQuery.error,
    allDOMElementsCaptured,
  );
  return (
    <div
      className={cx(
        "w-full overflow-hidden transition-[height]",
        isTopTab && !opened && "h-[60px]",
        !isTopTab && "h-0",
      )}
    >
      <div className={cn("z-0 w-full")}>
        <Accordion
          type="single"
          collapsible
          value={opened ? "item-1" : ""}
          onValueChange={(value) => {
            setOpened(!!value);
          }}
        >
          <AccordionItem value="item-1">
            <AccordionTrigger
              className={cx("w-full border-b px-4 text-xl font-semibold", {
                "hover:bg-[rgba(0,0,0,0.03)]": theme === "rgb(255, 255, 255)",
                "hover:bg-[rgba(255,255,255,0.03)]":
                  theme === "rgb(21, 32, 43)" || theme === "rgb(0, 0, 0)",
              })}
            >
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
                    {process.env.NODE_ENV === "development" && <DebugDialog />}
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
                      {meta.isLoading
                        ? "Loading post counts..."
                        : meta.data?.tweetsWithContent.toLocaleString() +
                          " posts" +
                          (settings.data?.openaiEmbeddingModel
                            ? " (" + settings.data.openaiEmbeddingModel + ")"
                            : "")}
                    </div>
                  </div>
                </div>
                <div id="wrapper" className="z-10 w-full">
                  {searchQuery.isFetching &&
                  allDOMElementsCaptured &&
                  capturedElements.data?.loadingElement ? (
                    <div
                      className="p-16"
                      dangerouslySetInnerHTML={{
                        __html: capturedElements.data.loadingElement,
                      }}
                    ></div>
                  ) : null}
                  {!allDOMElementsCaptured && <CapturedElementsChecklist />}
                  {settings.data && !settings.data.openaiApiKey && (
                    <div className="flex h-36 w-full flex-col items-center justify-center p-6">
                      <GearIcon className="h-16 w-16 text-gray-400" />
                      <h3 className="mt-2 text-xl font-semibold">
                        <div className="flex w-full flex-col justify-center">
                          <div>Start by setting your OpenAI API Key</div>
                          <SettingsDialog label="Open Settings" />
                        </div>
                      </h3>
                    </div>
                  )}
                  {settings.data &&
                    settings.data.openaiApiKey &&
                    !settings.data.openaiEmbeddingModel && (
                      <div className="flex h-36 w-full flex-col items-center justify-center p-6">
                        <GearIcon className="h-16 w-16 text-gray-400" />
                        <h3 className="mt-2 text-xl font-semibold">
                          <div className="flex w-full flex-col justify-center">
                            <div>Please select an embedding model</div>
                            <SettingsDialog label="Open Settings" />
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
                            <SettingsDialog label="Open Settings" />
                          </div>
                        ) : (
                          "Error fetching tweets."
                        )}
                      </h3>
                      {import.meta.env.MODE === "development" && (
                        <div className="text-destructive">
                          {searchQuery.error.message}
                        </div>
                      )}
                    </div>
                  ) : null}
                  {searchQuery.isSuccess &&
                  !searchQuery.isFetching &&
                  searchQuery.data.length > 0 &&
                  !searchResults &&
                  allDOMElementsCaptured ? (
                    <div className="flex h-36 w-full flex-col items-center justify-center">
                      <ExclamationTriangleIcon className="h-16 w-16 text-gray-400" />
                      <h3 className="mt-2 text-xl font-semibold">
                        An unexpected error occurred.
                      </h3>
                    </div>
                  ) : null}

                  {searchQuery.isSuccess &&
                  !searchQuery.isFetching &&
                  searchQuery.data.length === 0 ? (
                    <div className="flex h-36 w-full flex-col items-center justify-center">
                      <MagnifyingGlassIcon className="h-16 w-16 text-gray-400" />
                      <h3 className="mt-2 text-xl font-semibold">
                        No results.
                      </h3>
                    </div>
                  ) : null}
                  <div className="bg-[rgb(0, 0, 0)] bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"></div>
                  {!searchQuery.isFetching &&
                    searchResults?.map((searchResult, i) => {
                      return (
                        <a
                          href={searchResult.tweet.href}
                          key={i}
                          id={`search-result-${i}`}
                          onClick={() => {
                            console.log("uhh");
                          }}
                          className="transition"
                        >
                          <div
                            className={cx("transition duration-300", {
                              "hover:bg-[rgba(0,0,0,0.03)]":
                                theme === "rgb(255, 255, 255)",
                              "hover:bg-[rgba(255,255,255,0.03)]":
                                theme === "rgb(21, 32, 43)" ||
                                theme === "rgb(0, 0, 0)",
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
      </div>
    </div>
  );
};

const AppWithProviders = () => {
  return (
    <ErrorBoundary fallback={<div>Something went wrong</div>}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default AppWithProviders;
