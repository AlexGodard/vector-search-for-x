import { useState } from "react";
import { GearIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { cx } from "class-variance-authority";
import invariant from "tiny-invariant";

import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import { Input } from "@acme/ui/input";
import { NonIdealState } from "@acme/ui/shared/non-ideal-state";

import { useStorage } from "../../../hooks/useStorage";
import {
  capturedElementsItem,
  capturedElementsItemDefaultValue,
  settingsItem,
} from "../../../utils/storage";
import type { CapturedElements } from "../../../utils/storage";
import { getTweetsRepo } from "../../../utils/tweets-repo";
import {
  getAvatar,
  getBase,
  getBody,
  getBodyWithPhoto,
  getBodyWithVideo,
  getInteractionsSection,
  getUserName,
  toElement,
} from "../../dom_elements.content";
import { useInputChangeListener } from "../hooks/use-input-change-listener";
import CapturedElementsChecklist from "./captured-elements-checklist";
import DebugDialog from "./debug-dialog";
import SettingsDialog from "./settings-dialog";
import { useTheme } from "./theme-provider";
import { Tweet } from "./tweet";

const tweetsRepo = getTweetsRepo();

export const VectorSearch = ({
  opened,
  searchQuery,
}: {
  opened: boolean;
  searchQuery?: string;
}) => {
  const { theme } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [settings] = useStorage("settings", settingsItem);
  const [capturedElements] = useStorage(
    "capturedElements",
    capturedElementsItem,
  );
  const [contentFilter, setContentFilter] = useState<
    "has-media" | "text-only" | undefined
  >(undefined);

  const [nameFilter, setNameFilter] = useState("");
  const debouncedNameFilter = useDebounce(nameFilter, 500);

  const queryKey = [
    "search",
    debouncedNameFilter,
    contentFilter,
    searchQuery,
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
  const search = useQuery({
    queryKey,
    queryFn: async () => {
      invariant(settings.data, "Settings must be defined");
      invariant(searchQuery, "Search query must be defined");
      const tweets = await tweetsRepo.search({
        q: searchQuery,
        nameFilter: debouncedNameFilter,
        contentFilter,
        settings: settings.data,
      });

      return tweets;
    },
    staleTime: Infinity,
    enabled: Boolean(
      searchQuery &&
        opened &&
        settings.data?.openaiApiKey &&
        settings.data.openaiEmbeddingModel &&
        allDOMElementsCaptured,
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
          {search.isFetching &&
          allDOMElementsCaptured &&
          capturedElements.data?.loadingElement ? (
            <div
              className="p-16"
              dangerouslySetInnerHTML={{
                __html: capturedElements.data.loadingElement,
              }}
            ></div>
          ) : null}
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
          <div className="bg-[rgb(0, 0, 0)] hidden bg-[rgba(0,0,0,0.03)] bg-[rgba(255,255,255,0.03)]"></div>
          {!search.isFetching &&
            search.data?.map((tweet) => {
              return <Tweet tweet={tweet} key={tweet.tweetId} />;
            })}
        </div>
      </div>
    </>
  );
};
