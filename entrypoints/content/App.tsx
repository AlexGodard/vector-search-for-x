import { useEffect, useRef, useState } from "react";
import { GearIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { cx } from "class-variance-authority";
import qs from "qs";
import { ErrorBoundary } from "react-error-boundary";
import invariant from "tiny-invariant";

import { cn } from "@acme/ui";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@acme/ui/accordion";
import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import { Input } from "@acme/ui/input";
import { NonIdealState } from "@acme/ui/shared/non-ideal-state";

import Logo from "../../assets/input.svg";
import useIsTopTab from "../../hooks/useIsTopTab";
import { useStorage } from "../../hooks/useStorage";
import type { CapturedElements } from "../../utils/storage";
import {
  capturedElementsItem,
  capturedElementsItemDefaultValue,
  settingsItem,
} from "../../utils/storage";
import { getTweetsRepo } from "../../utils/tweets-repo";
import {
  getAvatar,
  getBase,
  getBody,
  getBodyWithPhoto,
  getBodyWithVideo,
  getInteractionsSection,
  getUserName,
  toElement,
} from "../dom_elements.content";
import CapturedElementsChecklist from "./components/captured-elements-checklist";
import DebugDialog from "./components/debug-dialog";
import SettingsDialog from "./components/settings-dialog";
import { ThemeProvider, useTheme } from "./components/theme-provider";
import { useInputChangeListener } from "./hooks/use-input-change-listener";
import { useSectionVisibility } from "./hooks/use-section-visiblity";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
});

const tweetsRepo = getTweetsRepo();
export const App = () => {
  console.log(Logo);
  const { theme } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const isTopTab = useIsTopTab();
  const [settings] = useStorage("settings", settingsItem);
  const [capturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );
  const ref = useRef(null);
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

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  const allDOMElementsCaptured = Object.keys(
    capturedElementsItemDefaultValue,
  ).every((key) =>
    Boolean(capturedElements.data?.[key as keyof CapturedElements]),
  );

  const searchQuery = useQuery({
    queryKey,
    queryFn: async () => {
      invariant(settings.data, "Settings must be defined");
      const tweets = await tweetsRepo.search({
        q: debouncedInput,
        nameFilter: debouncedNameFilter,
        contentFilter,
        settings: settings.data,
      });
      invariant(capturedElements.data, "Captured elements must be defined");
      const searchResultElements = [];
      const tweetTemplate = toElement(
        capturedElements.data.tweetWithPhotoElement,
      );
      for (const tweet of tweets) {
        const tweetElement = getBase(tweetTemplate);

        invariant(
          tweetElement?.children[0]?.children[0]?.children[0]?.children[0],
          "No avatar found",
        );

        tweetElement.children[0].children[0].children[0].children[0].innerHTML = `
          <div style="display: flex; padding-top: 12px;">
            <div style="margin-right: 8px;">${(await getAvatar(tweet)).outerHTML}</div>
            <div style="padding-bottom: 12px; width: 100%">
              ${(await getUserName(tweetTemplate, tweet)).outerHTML}
                <div style="padding: 1px"></div>
              ${tweet.mediaElements[0]?.type === "photo" ? (await getBodyWithPhoto(tweet)).outerHTML : ""}
              ${tweet.mediaElements[0]?.type === "video" ? (await getBodyWithVideo(tweet)).outerHTML : ""}
              ${tweet.mediaElements.length === 0 ? (await getBody(tweet)).outerHTML : ""}
              
              ${getInteractionsSection(tweetTemplate, tweet.interactions).outerHTML}
            </div>
          </div>
        `;
        searchResultElements.push({
          element: tweetElement,
          tweet,
        });
      }
      return searchResultElements;
    },
    staleTime: Infinity,
    enabled: Boolean(
      opened &&
        settings.data?.openaiApiKey &&
        settings.data.openaiEmbeddingModel &&
        allDOMElementsCaptured,
    ),
  });

  useSectionVisibility(opened, ref);
  useInputChangeListener(
    'input[data-testid="SearchBox_Search_Input"]',
    setInput,
  );
  useInputChangeListener('div[data-testid="ScrollSnap-List"]', setInput);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imgRef.current) {
      const img = imgRef.current;
      img.onload = () => {
        console.log("Yo what", img);
        const svgDocument = img.contentDocument;
        console.log(svgDocument);
        if (svgDocument) {
          const svgElement = svgDocument.querySelector("svg");
          if (svgElement) {
            svgElement.setAttribute("fill", "red");
          }
        }
      };
    }
  }, []);

  return (
    <>
      <SettingsDialog
        open={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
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
                className={cx("w-full border-b px-4 ", {
                  "hover:bg-[rgba(0,0,0,0.03)]": theme === "rgb(255, 255, 255)",
                  "hover:bg-[rgba(255,255,255,0.03)]":
                    theme === "rgb(21, 32, 43)" || theme === "rgb(0, 0, 0)",
                })}
              >
                <div className="flex items-center space-x-2">
                  <div>
                    <svg
                      className="stroke-primary"
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M16 7h.01" />
                      <path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20" />
                      <path d="m20 7 2 .5-2 .5" />
                      <path d="M10 18v3" />
                      <path d="M14 17.75V21" />
                      <path d="M7 18a6 6 0 0 0 3.84-10.61" />
                    </svg>
                  </div>
                  <div className="text-xl font-semibold">Vector Search</div>
                </div>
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
                      <Button
                        variant="link"
                        className="h-auto p-0 text-[rgb(29,155,240)]"
                        onClick={() => setIsSettingsOpen(true)}
                      >
                        Settings
                      </Button>
                      {process.env.NODE_ENV === "development" && (
                        <DebugDialog />
                      )}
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
                      <NonIdealState
                        title={"Please enter your OpenAI API Key"}
                        action={
                          <Button
                            variant="link"
                            className="h-auto p-0 text-[rgb(29,155,240)]"
                            onClick={() => setIsSettingsOpen(true)}
                          >
                            Open Settings
                          </Button>
                        }
                        icon={GearIcon}
                      />
                    )}
                    {settings.data?.openaiApiKey &&
                      !settings.data.openaiEmbeddingModel && (
                        <NonIdealState
                          title={"Please select an embedding model"}
                          action={
                            <Button
                              variant="link"
                              className="h-auto p-0 text-[rgb(29,155,240)]"
                              onClick={() => setIsSettingsOpen(true)}
                            >
                              Open Settings
                            </Button>
                          }
                          icon={GearIcon}
                        />
                      )}
                    {searchQuery.isError &&
                      searchQuery.error.message.includes(
                        "Incorrect API key provided",
                      ) && (
                        <NonIdealState
                          title={"Invalid API key."}
                          description={"Please enter a valid OpenAI API Key."}
                          action={
                            <Button
                              variant="link"
                              className="h-auto p-0 text-[rgb(29,155,240)]"
                              onClick={() => setIsSettingsOpen(true)}
                            >
                              Open Settings
                            </Button>
                          }
                        />
                      )}
                    {searchQuery.isError &&
                      !searchQuery.error.message.includes(
                        "Incorrect API key",
                      ) && (
                        <NonIdealState
                          title={"Error fetching tweets."}
                          description={searchQuery.error.message}
                          action={searchQuery.error.stack}
                        />
                      )}

                    {searchQuery.isSuccess &&
                      !searchQuery.isFetching &&
                      searchQuery.data.length === 0 && (
                        <NonIdealState
                          icon={MagnifyingGlassIcon}
                          title={"No results found."}
                          description={`(searched ${meta.data?.tweetsWithContent} posts)`}
                        />
                      )}
                    <div className="bg-[rgb(0, 0, 0)] bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"></div>
                    {!searchQuery.isFetching &&
                      searchQuery.data?.map((searchResult, i) => {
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
    </>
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
