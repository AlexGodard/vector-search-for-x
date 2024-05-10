import { useState } from "react";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { ReloadIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "~components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~components/ui/dialog";
import { Label } from "~components/ui/label";
import { RadioGroup, RadioGroupItem } from "~components/ui/radio-group";
import { storage } from "~storage";
import { cx } from "class-variance-authority";

export const RecreateEmbeddings = ({
  embeddingModel,
  open,
  onClose,
  missingEmbeddingsOnOtherModel,
}: {
  embeddingModel: string;
  open: boolean;
  onClose: (refresh?: boolean) => void;
  missingEmbeddingsOnOtherModel: number;
}) => {
  const [, setOpenaiEmbeddingModel] = useStorage(
    {
      key: "openaiEmbeddingModel",
      instance: storage,
    },
    (value) => value || "text-embedding-3-small",
  );
  const { data: meta } = useQuery({
    queryKey: ["meta"],
    queryFn: () => sendToBackground({ name: "meta" }),
  });
  const [choice, setChoice] = useState<"create-embeddings" | "clear-history">(
    undefined,
  );

  const calculateCost = (count: number) => {
    // Define costs per million tokens for different models
    const costsPerMillionTokens = {
      "text-embedding-3-small": 0.02,
      "text-embedding-3-large": 0.13,
    };

    // Calculate tokens assuming some average tokens per post (e.g., 100 tokens)
    const tokensPerPost = 100;
    const totalTokens = count * tokensPerPost;

    // Calculate cost based on the model and total tokens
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
    mutationFn: () =>
      sendToBackground({ name: "createEmbeddings", body: { embeddingModel } }),
    onSuccess: async () => {
      void setOpenaiEmbeddingModel(embeddingModel);
      onClose(true);
    },
  });

  const clearHistory = useMutation({
    mutationKey: ["clear-history"],
    mutationFn: () => sendToBackground({ name: "resetDatabase" }),
    onSuccess: async () => {
      void setOpenaiEmbeddingModel(embeddingModel);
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

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Generate embeddings or clear history?</DialogTitle>
          <DialogDescription>
            Switching to {embeddingModel} while keeping previously seen posts
            searchable requires creating new embeddings.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={choice}
          onValueChange={(value) => {
            console.log("New value");
            setChoice(value as any);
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
              <Label htmlFor="create-embeddings" className="block">
                Create {missingEmbeddingsOnOtherModel} embeddings
              </Label>
              <Label
                htmlFor="create-embeddings"
                className="block font-medium text-muted-foreground"
              >
                Will cost around ${calculateCost(missingEmbeddingsOnOtherModel)}
              </Label>
            </div>
            <RadioGroupItem value="create-embeddings" id="create-embeddings" />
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
                You will lose to ability to search {meta?.count} posts
              </Label>
            </div>
            <RadioGroupItem value="clear-history" id="clear-history" />
          </label>
        </RadioGroup>
        <DialogFooter>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={
              !choice || clearHistory.isPending || createEmbeddings.isPending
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
      </DialogContent>
    </Dialog>
  );
};
