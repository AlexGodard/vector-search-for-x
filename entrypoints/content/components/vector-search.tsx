import { useEffect, useState } from "react";
import { GearIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { formatDistanceToNow } from "date-fns";
import { TextIcon, ZapIcon } from "lucide-react";
import theme from "tailwindcss/defaultTheme";
import invariant from "tiny-invariant";
import { browser } from "wxt/browser";

import { cn } from "@acme/ui";
import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import { Input } from "@acme/ui/input";
import { NonIdealState } from "@acme/ui/shared/non-ideal-state";
import { Toaster } from "@acme/ui/sonner";
import { ToasterReact } from "@acme/ui/sonner-react";

import { useStorage } from "../../../hooks/useStorage";
import {
  countItem,
  popupStateItem,
  settingsItem,
} from "../../../utils/storage";
import { getTweetsRepo } from "../../../utils/tweets-repo";
import SettingsDialog from "./settings-dialog";
import { useTheme } from "./theme-provider";
import { Tweet } from "./tweet";

const tweetsRepo = getTweetsRepo();

export const VectorSearch = ({
  opened,
  searchQuery,
  onSearchQueryChange,
  saveStateInBrowser,
  tuckAwayFilters,
}: {
  opened: boolean;
  searchQuery?: string;
  onSearchQueryChange: (searchQuery?: string) => void;
  tuckAwayFilters: boolean;
  saveStateInBrowser: boolean;
}) => {
  const [popupState, setPopupState] = useStorage("popupState", popupStateItem);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [settings] = useStorage("settings", settingsItem);
  const [contentFilter, setContentFilter] = useState<
    "has-media" | "text-only" | undefined
  >(undefined);

  const [nameFilter, setNameFilter] = useState<string | undefined>(undefined);
  const [showFilters, setShowFilters] = useState(!tuckAwayFilters);
  const debouncedNameFilter = useDebounce(nameFilter, 500);

  const appliedFiltersCount = [nameFilter, contentFilter].filter(
    Boolean,
  ).length;

  const queryKey = [
    "search",
    debouncedNameFilter,
    contentFilter,
    searchQuery,
    JSON.stringify(settings.data),
  ];
  useEffect(() => {
    if (popupState.isFetched && saveStateInBrowser) {
      setContentFilter(popupState.data?.contentFilter);
      onSearchQueryChange(popupState.data?.searchQuery);
      setNameFilter(popupState.data?.nameFilter);
    }
  }, [popupState.isFetched, saveStateInBrowser]);

  useEffect(() => {
    if (saveStateInBrowser) {
      void setPopupState({
        contentFilter,
        searchQuery,
        nameFilter: debouncedNameFilter,
      });
    }
  }, [contentFilter, searchQuery, debouncedNameFilter, saveStateInBrowser]);

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  const [count, setCount] = useStorage("count", countItem, true);

  useEffect(() => {
    if (meta.data?.tweetsWithContent) {
      void setCount(meta.data.tweetsWithContent);
    }
  }, [meta.data?.tweetsWithContent]);

  const enableSearch = Boolean(
    searchQuery &&
      opened &&
      settings.data?.openaiApiKey &&
      settings.data.openaiEmbeddingModel,
  );
  const search = useQuery({
    queryKey,
    queryFn: async () => {
      invariant(settings.data, "Settings must be defined");
      invariant(searchQuery, "Search query must be defined");
      return tweetsRepo.search({
        q: searchQuery,
        nameFilter: debouncedNameFilter,
        contentFilter,
        settings: settings.data,
      });
    },
    enabled: enableSearch,
  });
  const shouldShowSpinner = search.isFetching && settings.data?.openaiApiKey;
  console.log({
    shouldShowSpinner,
    "search.isFetching": search.isFetching,
    searchQuery,
  });

  const { theme } = useTheme();

  return (
    <>
      <SettingsDialog
        open={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
      <ToasterReact
        richColors
        closeButton
        theme={theme === "rgb(255, 255, 255)" ? "light" : "dark"}
      />
      <div>
        <div
          className={cn(
            "border-b py-2",
            tuckAwayFilters ? "px-4 py-2" : "px-2 py-4",
          )}
        >
          <div className="flex w-full justify-between space-x-4 px-2">
            <Button
              variant="link"
              className="h-auto p-0 text-[rgb(29,155,240)]"
              onClick={() => setShowFilters(!showFilters)}
            >
              {showFilters ? "Hide" : "Show"} Filters{" "}
              {!showFilters && appliedFiltersCount
                ? `(${appliedFiltersCount})`
                : ""}
            </Button>
            <Button
              variant="link"
              className="h-auto p-0 text-[rgb(29,155,240)]"
              onClick={() => setIsSettingsOpen(true)}
            >
              Settings
            </Button>
          </div>
          {showFilters && (
            <div className="flex items-center space-x-4 px-2 py-2">
              <Input
                type="handle"
                id="handle"
                className="w-full"
                placeholder="Filter by handle / username..."
                onChange={(event) => setNameFilter(event.target.value)}
                value={nameFilter ?? ""}
              />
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
                    className="whitespace-nowrap text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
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
                    className="whitespace-nowrap text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Text Only
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="px-2 pt-4 text-xs">
            <div>
              {meta.isLoading && "Loading post counts..."}
              {!meta.isLoading && meta.isSuccess && (
                <span>{count.data?.toLocaleString() + " posts indexed"}</span>
              )}
            </div>
          </div>
        </div>
        <div id="wrapper" className="z-10 w-full">
          {shouldShowSpinner && (
            <div className="flex justify-center py-16">
              <div className="size-[26px] animate-spin duration-700">
                <svg className="h-full w-full" viewBox="0 0 32 32">
                  <circle
                    cx="16"
                    cy="16"
                    fill="none"
                    r="14"
                    strokeWidth={4}
                    className="stroke-[rgb(29,155,240)] opacity-20"
                  ></circle>
                  <circle
                    cx="16"
                    cy="16"
                    fill="none"
                    r="14"
                    strokeWidth={4}
                    className="stroke-[rgb(29,155,240)]"
                    style={{
                      strokeDashoffset: 60,
                      strokeDasharray: 80,
                    }}
                  ></circle>
                </svg>
              </div>
            </div>
          )}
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
          {search.isError &&
            search.error.message.includes("Incorrect API key provided") && (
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
          {search.isError &&
            !search.error.message.includes("Incorrect API key") && (
              <NonIdealState
                title={"Error fetching tweets."}
                description={search.error.message}
                action={search.error.stack}
              />
            )}

          {search.isSuccess &&
            !search.isFetching &&
            search.data.length === 0 && (
              <NonIdealState
                icon={MagnifyingGlassIcon}
                title={"No results found."}
                description={`(searched ${meta.data?.tweetsWithContent} posts)`}
              />
            )}

          {!search.isFetching &&
            !searchQuery &&
            settings.data?.openaiApiKey && (
              <NonIdealState
                icon={MagnifyingGlassIcon}
                title={"Ready to explore?"}
                description={`Enter a query to search across ${count.data} tweets.`}
                action={
                  <div className="flex justify-center space-x-4">
                    <div className="flex items-center space-x-1">
                      <TextIcon className="size-5" />
                      <div>{settings.data.openaiEmbeddingModel} model</div>
                    </div>
                    <div className="flex items-center space-x-1">
                      <ZapIcon className="size-5" />
                      <div>Fast Vector Search</div>
                    </div>
                  </div>
                }
              />
            )}
          <div
            id="tailwind-trigger"
            className="bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"
          ></div>
          <div className="divide-y">
            {!search.isFetching &&
              enableSearch &&
              search.data?.map((tweet) => {
                return <Tweet tweet={tweet} key={tweet.tweetId} />;
              })}
          </div>
        </div>
      </div>
    </>
  );
};
