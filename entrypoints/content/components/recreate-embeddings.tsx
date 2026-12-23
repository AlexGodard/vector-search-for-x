import { useEffect, useState } from "react";
import { ReloadIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { cx } from "class-variance-authority";
import invariant from "tiny-invariant";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { NonIdealState } from "@/components/ui/non-ideal-state";

import { useStorage } from "../../../hooks/useStorage";
import type { Settings } from "../../../shared/settings";
import { getDriveStorage } from "../../../utils/drive-storage";
import { settingsItem } from "../../../utils/storage";
import { getTweetsRepo } from "../../../utils/tweets-repo";

const tweetsRepo = getTweetsRepo();
const driveStorage = getDriveStorage();

const RecreateEmbeddings = ({
  embeddingModel,
  onClose,
}: {
  embeddingModel: Settings["openaiEmbeddingModel"] | undefined;
  onClose: (refresh?: boolean) => void;
}) => {
  const [settings] = useStorage("settings", settingsItem);
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
    enabled: false,
  });
  const [choice, setChoice] = useState<
    "create-embeddings" | "clear-history" | undefined
  >(undefined);

  const calculateCost = (count: number) => {
    // Define costs per million tokens for different models
    const costsPerMillionTokens = {
      "text-embedding-3-small": 0.02,
      "text-embedding-3-large": 0.13,
    };

    // Calculate tokens assuming some average tokens per post (e.g., 100 tokens)
    const tokensPerPost = 50;
    const totalTokens = count * tokensPerPost;

    // Calculate cost based on the model and total tokens
    invariant(embeddingModel, "Embedding model is required");
    const costPerMillionTokens = costsPerMillionTokens[embeddingModel];
    const cost = (totalTokens / 1_000_000) * costPerMillionTokens;

    return cost.toFixed(5); // Returns the cost with two decimal places
  };

  const handleClose = () => {
    setChoice(undefined);
    onClose();
  };

  const createEmbeddings = useMutation({
    mutationKey: ["create-embeddings"],
    mutationFn: async () => {
      invariant(embeddingModel, "Embedding model is required");
      return tweetsRepo.createEmbeddings(embeddingModel);
    },
    onSuccess: () => {
      onClose(true);
      return driveStorage.sync();
    },
  });

  const clearHistory = useMutation({
    mutationKey: ["clear-history"],
    mutationFn: () => tweetsRepo.deleteAll(),
    onSuccess: () => {
      onClose(true);
    },
  });

  const handleSave = () => {
    if (choice === "create-embeddings") {
      createEmbeddings.mutate();
    } else if (choice === "clear-history") {
      clearHistory.mutate();
    }
  };

  const sync = useMutation({
    mutationKey: ["sync"],
    mutationFn: async () => {
      return driveStorage.sync();
    },
    onSuccess: async () => {
      await meta.refetch();
    },
  });

  useEffect(() => {
    if (settings.data?.cloudSyncEnabled && embeddingModel) {
      sync.mutate();
    }
  }, [embeddingModel]);

  const missingEmbeddings =
    embeddingModel && meta.data && !meta.isFetching && !sync.isPending
      ? meta.data.count - meta.data[embeddingModel]
      : undefined;

  useEffect(() => {
    if (missingEmbeddings === 0 && embeddingModel) {
      onClose(true);
    }
  }, [meta.isFetching]);

  if (!embeddingModel) {
    return null;
  }

  return (
    <Dialog
      open={Boolean(embeddingModel)}
      onOpenChange={(nextOpen: boolean) => {
        if (!nextOpen) {
          handleClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        {meta.isFetching || sync.isPending ? (
          <NonIdealState
            icon={ReloadIcon}
            title="Checking current embeddings..."
            iconClassName="animate-spin"
          ></NonIdealState>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Generate embeddings or clear history?</DialogTitle>
              <DialogDescription>
                Switching to {embeddingModel} while keeping previously seen
                posts searchable requires creating new embeddings.
              </DialogDescription>
            </DialogHeader>

            <RadioGroup
              value={choice}
              onValueChange={(value: "create-embeddings" | "clear-history") => {
                setChoice(value);
              }}
              className="w-full grid-cols-1"
            >
              <label
                htmlFor="create-embeddings"
                className={cx(
                  "flex items-center justify-between rounded border p-4 hover:cursor-pointer hover:border-accent-foreground hover:bg-accent hover:text-accent-foreground",
                  {
                    "border-popover-foreground bg-popover text-popover-foreground":
                      choice === "create-embeddings",
                  },
                )}
              >
                <div className="space-y-2">
                  <Label
                    htmlFor="create-embeddings"
                    className="block hover:cursor-pointer"
                  >
                    Create {missingEmbeddings} embeddings
                  </Label>
                  <Label
                    htmlFor="create-embeddings"
                    className="block font-medium text-muted-foreground hover:cursor-pointer"
                  >
                    Will cost around ${calculateCost(missingEmbeddings ?? 0)}
                  </Label>
                </div>
                <RadioGroupItem
                  value="create-embeddings"
                  id="create-embeddings"
                />
              </label>
              <label
                htmlFor="clear-history"
                className={cx(
                  "flex items-center justify-between rounded border p-4 hover:cursor-pointer hover:border-accent-foreground hover:bg-accent hover:text-accent-foreground",
                  {
                    "border-popover-foreground bg-popover text-popover-foreground":
                      choice === "clear-history",
                  },
                )}
              >
                <div className="space-y-2">
                  <Label
                    htmlFor="clear-history"
                    className="block hover:cursor-pointer"
                  >
                    Clear history
                  </Label>
                  <Label
                    htmlFor="clear-history"
                    className="block font-medium text-muted-foreground hover:cursor-pointer"
                  >
                    You will lose to ability to search{" "}
                    {meta.data?.tweetsWithContent} posts
                  </Label>
                </div>
                <RadioGroupItem value="clear-history" id="clear-history" />
              </label>
            </RadioGroup>

            {createEmbeddings.isError && (
              <div className="text-destructive">
                {createEmbeddings.error.message}
              </div>
            )}
            <DialogFooter>
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={
                  !choice ||
                  clearHistory.isPending ||
                  createEmbeddings.isPending
                }
              >
                {(clearHistory.isPending || createEmbeddings.isPending) && (
                  <ReloadIcon className="mr-2 h-4 w-4 animate-spin" />
                )}
                {clearHistory.isPending && "Clearing history..."}
                {createEmbeddings.isPending && "Creating embeddings..."}
                {!clearHistory.isPending &&
                  !createEmbeddings.isPending &&
                  "Continue"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RecreateEmbeddings;
