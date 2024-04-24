import { useState } from "react";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "~components/ui/button";
import { Checkbox } from "~components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~components/ui/dialog";
import { Input } from "~components/ui/input";
import { Label } from "~components/ui/label";
import { storage } from "~storage";

export const SettingsDialog = () => {
  const [showAreYouSure, setShowAreYouSure] = useState(false);
  const [displayScores, setDisplayScores] = useStorage({
    key: "displayScores",
    instance: storage,
  });
  console.log(displayScores, "DISPLAY SCORES");
  const [openaiApiKey, setOpenaiApiKey] = useStorage({
    key: "openaiApiKey",
    instance: storage,
  });

  const [numTokens, setNumTokens] = useStorage({
    key: "numTokens",
    instance: storage,
  });

  const client = useQueryClient();
  const resetBrowsingHistory = useMutation({
    mutationKey: ["reset-browsing-history"],
    mutationFn: () => sendToBackground({ name: "resetDatabase" }),
    onSuccess: () => {
      return client.invalidateQueries();
    },
  });

  return (
    <Dialog>
      <DialogTrigger>
        <Button variant="link" className="h-auto p-0 text-[rgb(29,155,240)]">
          Settings
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vector Search Settings</DialogTitle>
          <DialogDescription className="space-y-2">
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <Label htmlFor="openaiApiKey">OpenAI API Key</Label>
              <Input
                type="text"
                id="openaiApiKey"
                placeholder="sk-proj-..."
                value={openaiApiKey}
                onChange={(event) => setOpenaiApiKey(event.target.value)}
              />
            </div>
            <div>
              Estimated cost so far: ${(Number(numTokens) * 2e-8).toFixed(5)}
            </div>
            <div className="items-top flex space-x-2">
              <Checkbox
                id="displayScores"
                onCheckedChange={setDisplayScores}
                checked={displayScores}
              />
              <Label htmlFor="displayScores">Display scores</Label>
            </div>
            {!showAreYouSure ? (
              <Button
                variant="link"
                className="h-auto p-0 text-[rgb(29,155,240)]"
                onClick={() => {
                  setShowAreYouSure(true);
                }}
              >
                Reset browsing history
              </Button>
            ) : (
              <div className="space-x-2">
                <span>Are you sure?</span>
                <Button
                  variant="link"
                  className="h-auto p-0 text-[rgb(29,155,240)]"
                  onClick={() => {
                    resetBrowsingHistory.mutate();
                    setNumTokens(0);
                    setShowAreYouSure(false);
                  }}
                >
                  Yes
                </Button>
                <span>/</span>
                <Button
                  variant="link"
                  className="h-auto p-0 text-[rgb(29,155,240)]"
                  onClick={() => setShowAreYouSure(false)}
                >
                  No
                </Button>
              </div>
            )}
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};
