import { useEffect, useState } from "react";
import { GearIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import invariant from "tiny-invariant";

import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import { Input } from "@acme/ui/input";
import { NonIdealState } from "@acme/ui/shared/non-ideal-state";

import { useStorage } from "../../../hooks/useStorage";
import { popupStateItem, settingsItem } from "../../../utils/storage";
import { getTweetsRepo } from "../../../utils/tweets-repo";
import SettingsDialog from "./settings-dialog";
import { Tweet } from "./tweet";

const tweetsRepo = getTweetsRepo();

export const VectorSearch = ({
  opened,
  searchQuery,
  onSearchQueryChange,
}: {
  opened: boolean;
  searchQuery?: string;
  onSearchQueryChange: (searchQuery?: string) => void;
}) => {
  const [popupState, setPopupState] = useStorage("popupState", popupStateItem);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [settings] = useStorage("settings", settingsItem);
  const [contentFilter, setContentFilter] = useState<
    "has-media" | "text-only" | undefined
  >(undefined);

  const [nameFilter, setNameFilter] = useState<string | undefined>(undefined);
  const [showFilters, setShowFilters] = useState(false);
  const debouncedNameFilter = useDebounce(nameFilter, 500);

  const queryKey = [
    "search",
    debouncedNameFilter,
    contentFilter,
    searchQuery,
    JSON.stringify(settings),
  ];
  useEffect(() => {
    if (popupState.isFetched) {
      setContentFilter(popupState.data?.contentFilter);
      onSearchQueryChange(popupState.data?.searchQuery);
      setNameFilter(popupState.data?.nameFilter);
    }
  }, [popupState.isFetched]);

  useEffect(() => {
    void setPopupState({
      contentFilter,
      searchQuery,
      nameFilter: debouncedNameFilter,
    });
  }, [contentFilter, searchQuery, debouncedNameFilter]);

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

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

    enabled: Boolean(
      searchQuery &&
        opened &&
        settings.data?.openaiApiKey &&
        settings.data.openaiEmbeddingModel,
    ),
  });

  return (
    <>
      <SettingsDialog
        open={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
      <div className="divide-y">
        <div className="p-4">
          <div className="flex w-full justify-between space-x-4">
            <Button
              variant="link"
              className="h-auto p-0 text-[rgb(29,155,240)]"
              onClick={() => setShowFilters(!showFilters)}
            >
              {showFilters ? "Hide" : "Show"} Filters +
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
            <div className="flex items-center space-x-4 py-4">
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

          <div className="pt-2 text-xs">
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
          {search.isFetching && (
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
          <div
            id="tailwind-trigger"
            className="bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"
          ></div>
          {!search.isFetching &&
            search.data
              ?.filter((tweet) => tweet.content.includes("PEDE MAIS UM"))
              .map((tweet) => {
                return <Tweet tweet={tweet} key={tweet.tweetId} />;
              })}
        </div>
      </div>
    </>
  );
};
