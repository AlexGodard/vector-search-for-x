import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, ReloadIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { useForm, useWatch } from "react-hook-form";
import { omit } from "remeda";
import invariant from "tiny-invariant";
import { z } from "zod";

import { axiomIngest } from "@acme/hooks/utils";
import { cn } from "@acme/ui";
import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@acme/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@acme/ui/form";
import { Input } from "@acme/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@acme/ui/select";

import { useStorage } from "../../../hooks/useStorage";
import { getDriveStorage } from "../../../utils/drive-storage";
import { countItem, settingsItem } from "../../../utils/storage";
import { getTweetsRepo } from "../../../utils/tweets-repo";
import RecreateEmbeddings from "./recreate-embeddings";

const formSchema = z.object({
  displayScores: z.boolean(),
  openaiApiKey: z.string(),
  openaiEmbeddingModel: z.enum([
    "text-embedding-3-small",
    "text-embedding-3-large",
  ]),
  maxNumberOfResults: z.number(),
  hideResultsUnder: z.number(),
  //sendUsageStatistics: z.boolean(),
  showOriginalThumbnailSizes: z.boolean(),
});

const tweetsRepo = getTweetsRepo();
const driveStorage = getDriveStorage();

const SettingsDialog = ({
  open,
  onClose,
}: {
  open: boolean;
  onClose: (open: boolean) => void;
}) => {
  const [showAreYouSure, setShowAreYouSure] = useState(false);
  const [pendingEmbeddingsModel, setPendingEmbeddingsModel] = useState<
    "text-embedding-3-small" | "text-embedding-3-large" | undefined
  >();
  const [settings, setSettings] = useStorage("settings", settingsItem);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: settings.data,
  });

  useEffect(() => {
    if (open) {
      form.reset(settings.data);
    }
  }, [open]);

  const { data } = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  const client = useQueryClient();
  const resetBrowsingHistory = useMutation({
    mutationKey: ["reset-browsing-history"],
    mutationFn: () => tweetsRepo.deleteAll(),
    onSuccess: async () => {
      await client.invalidateQueries();
      setShowAreYouSure(false);
      void countItem.setValue(0);
    },
  });

  const openaiApiKey = useWatch({
    name: "openaiApiKey",
    control: form.control,
  });
  const validateApiKey = useQuery({
    queryKey: ["validate-api-key", openaiApiKey],
    queryFn: () =>
      fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-3.5-turbo",
          messages: [{ role: "user", content: "hello" }],
        }),
      }),
    enabled: form.getFieldState("openaiApiKey").isDirty,
  });

  useEffect(() => {
    if (!validateApiKey.isFetching && validateApiKey.isSuccess) {
      if (validateApiKey.data.status === 401) {
        form.setError(
          "openaiApiKey",
          { type: "custom", message: "Invalid API key." },
          { shouldFocus: true },
        );
      } else {
        void setSettings({ openaiApiKey: form.getValues("openaiApiKey") });
        form.clearErrors("openaiApiKey");
      }
    }
  }, [validateApiKey.isFetching, validateApiKey.isSuccess]);

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  const sync = useMutation({
    mutationKey: ["sync"],
    mutationFn: async () => {
      return driveStorage.sync();
    },
    onSuccess: () => {
      void meta.refetch();
    },
  });

  const generateFakeTweets = useMutation({
    mutationKey: ["generateFakeTweets"],
    mutationFn: async () => {
      return driveStorage.generateAndStoreFakeTweets(5000, 3);
    },
    onSuccess: () => {
      void meta.refetch();
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    invariant(import.meta.env.VITE_AXIOM_DATASET, "AXIOM_DATASET is required");
    invariant(import.meta.env.VITE_AXIOM_TOKEN, "AXIOM_TOKEN is required");
    void axiomIngest(
      {
        msg: "Saved settings",
        data: JSON.stringify({
          ...values,
          openaiApiKey: values.openaiApiKey ? "<redacted>" : undefined,
        }),
      },
      {
        app: "vector-search-for-x",
        datasetName: import.meta.env.VITE_AXIOM_DATASET,
        token: import.meta.env.VITE_AXIOM_TOKEN,
        environment: import.meta.env.MODE,
      },
    );
    await setSettings(values);
    onClose(false);
  }

  return (
    <>
      <RecreateEmbeddings
        embeddingModel={pendingEmbeddingsModel}
        onClose={async (success) => {
          if (success) {
            invariant(pendingEmbeddingsModel, "Embedding model is required");
            const newSettings = await setSettings({
              openaiEmbeddingModel: pendingEmbeddingsModel,
            });
            // form.setValue("openaiEmbeddingModel", pendingEmbeddingsModel);
            void client.invalidateQueries();
            form.reset(newSettings);
          }
          setPendingEmbeddingsModel(undefined);
        }}
      />
      <Dialog open={open} onOpenChange={(value) => onClose(value)}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Vector Search Settings</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="space-y-4">
                <div className="space-y-2">
                  <FormField
                    control={form.control}
                    name="openaiApiKey"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        {import.meta.env.VITE_OPENAI_API_KEY ? (
                          <div>{import.meta.env.VITE_OPENAI_API_KEY}</div>
                        ) : (
                          ""
                        )}
                        {import.meta.env.MODE === "development" && (
                          <Button
                            type="button"
                            disabled={generateFakeTweets.isPending}
                            className="block"
                            onClick={() => generateFakeTweets.mutateAsync()}
                          >
                            {generateFakeTweets.isPending
                              ? "Generating..."
                              : "Generate fake tweets"}
                          </Button>
                        )}
                        <FormLabel>
                          OpenAI API Key{" "}
                          <a
                            target="_blank"
                            className="h-auto p-0 text-[rgb(29,155,240)]"
                            href="https://platform.openai.com/account/api-keys"
                          >
                            (Get Key Here)
                          </a>
                        </FormLabel>
                        <FormControl>
                          <div className="flex w-full items-center space-x-2">
                            <Input
                              wrapperClassName="w-full"
                              type="password"
                              placeholder="sk-proj-..."
                              {...field}
                              onChange={(e) => {
                                field.onChange(e.target.value);
                              }}
                            />
                            <CheckIcon
                              className={cn(
                                "h-6 w-6",
                                field.value &&
                                  !fieldState.error &&
                                  !validateApiKey.isFetching
                                  ? "visible"
                                  : "invisible",
                              )}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    disabled={Boolean(
                      (form.getFieldState("openaiApiKey").error ??
                        !form.getValues("openaiApiKey")) ||
                        validateApiKey.isFetching,
                    )}
                    control={form.control}
                    name="openaiEmbeddingModel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Embedding Model</FormLabel>
                        <FormControl>
                          <Select
                            disabled={field.disabled}
                            onValueChange={(
                              value:
                                | "text-embedding-3-small"
                                | "text-embedding-3-large",
                            ) => {
                              invariant(meta.data, "Data is required");
                              const missingEmbeddingsForNewModel =
                                meta.data.count - meta.data[value];
                              if (
                                !settings.data?.cloudSyncEnabled &&
                                missingEmbeddingsForNewModel === 0
                              ) {
                                field.onChange(value);
                              } else {
                                setPendingEmbeddingsModel(value);
                              }
                            }}
                            value={field.value}
                          >
                            <SelectTrigger className="w-[260px]">
                              <SelectValue placeholder="Select a model" />
                            </SelectTrigger>
                            <SelectContent id={"openaiEmbeddingModel"}>
                              <SelectGroup>
                                <SelectLabel>Embedding Models</SelectLabel>
                                <SelectItem value="text-embedding-3-small">
                                  text-embedding-3-small
                                </SelectItem>
                                <SelectItem value="text-embedding-3-large">
                                  text-embedding-3-large
                                </SelectItem>
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormDescription>
                          Estimated cost so far: $
                          {(
                            Number(data?.["text-embedding-3-small"] ?? 0) *
                              50 *
                              2e-8 +
                            Number(data?.["text-embedding-3-large"] ?? 0) *
                              50 *
                              13e-8
                          ).toFixed(5)}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="p-0"></div>
                  <div className="space-y-2 rounded-lg border p-3 shadow-sm">
                    <FormField
                      control={form.control}
                      name="displayScores"
                      render={({ field }) => (
                        <FormItem className="flex h-8 flex-row items-center justify-between space-y-0">
                          <FormLabel>Display scores</FormLabel>
                          <FormControl className="">
                            <Checkbox
                              onCheckedChange={field.onChange}
                              checked={field.value}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="maxNumberOfResults"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex flex-row items-center justify-between space-y-0">
                            <FormLabel>Max number of results</FormLabel>
                            <FormControl>
                              <Input
                                className="w-auto"
                                type="number"
                                max={20}
                                min={1}
                                {...field}
                                onChange={(e) => {
                                  field.onChange(Number(e.target.value));
                                }}
                              />
                            </FormControl>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="hideResultsUnder"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex flex-row items-center justify-between space-y-0">
                            <FormLabel>Hide results under this score</FormLabel>
                            <FormControl>
                              <Input
                                className="w-auto"
                                type="number"
                                max={1}
                                step={0.01}
                                min={0}
                                {...field}
                                onChange={(e) => {
                                  field.onChange(Number(e.target.value));
                                }}
                              />
                            </FormControl>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {/*<FormField
                      control={form.control}
                      name="sendUsageStatistics"
                      render={({ field }) => (
                        <div>
                          <FormItem className="flex h-8 flex-row items-center justify-between space-y-0">
                            <FormLabel>Send anonymous crash reports</FormLabel>
                            <FormControl className="">
                              <Checkbox
                                onCheckedChange={field.onChange}
                                checked={field.value}
                              />
                            </FormControl>
                          </FormItem>
                          <div className="text-xs text-muted-foreground">
                            This helps us improve the extension. No search
                            queries are collected.
                          </div>
                        </div>
                      )}
                    />*/}
                    <FormField
                      control={form.control}
                      name="showOriginalThumbnailSizes"
                      render={({ field }) => (
                        <div>
                          <FormItem className="flex h-8 flex-row items-center justify-between space-y-0">
                            <FormLabel>
                              Display thumbnails in original size
                            </FormLabel>
                            <FormControl className="">
                              <Checkbox
                                onCheckedChange={field.onChange}
                                checked={field.value}
                              />
                            </FormControl>
                          </FormItem>
                          <div className="text-xs text-muted-foreground">
                            This will more closely match the look of X.com, but
                            will decrease your ability to scan through search
                            results quickly.
                          </div>
                        </div>
                      )}
                    />
                  </div>
                </div>
                {meta.data && (
                  <div>
                    <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                      <span>
                        Last cloud sync:{" "}
                        {meta.data.lastSyncedAt &&
                          settings.data?.cloudSyncEnabled &&
                          formatDistanceToNow(meta.data.lastSyncedAt, {
                            addSuffix: true,
                          })}
                        {!meta.data.lastSyncedAt &&
                          settings.data?.cloudSyncEnabled &&
                          "never"}
                        {!settings.data?.cloudSyncEnabled && " disabled"} •{" "}
                      </span>
                      {settings.data?.cloudSyncEnabled && (
                        <div className="flex items-center space-x-1">
                          <Button
                            type="button"
                            onClick={() => sync.mutate()}
                            variant="link"
                            className="h-auto p-0 text-xs text-[rgb(29,155,240)]"
                            disabled={sync.isPending}
                          >
                            {sync.isPending ? "Syncing..." : "Sync Now"}
                          </Button>
                          {sync.isPending && (
                            <ReloadIcon className="ml-1 inline-block size-3 animate-spin text-[rgb(29,155,240)]" />
                          )}
                          <div>•</div>
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={async () => {
                          void setSettings({
                            cloudSyncEnabled: !settings.data?.cloudSyncEnabled,
                          });
                          if (!settings.data?.cloudSyncEnabled) {
                            await sync.mutateAsync();
                          }
                        }}
                        variant="link"
                        className="h-auto p-0 text-xs text-[rgb(29,155,240)]"
                      >
                        {settings.data?.cloudSyncEnabled ? "Disable" : "Enable"}
                      </Button>
                    </div>
                    {sync.data?.success && (
                      <div>
                        Pushed: {sync.data.pushedCount}, Pulled:{" "}
                        {sync.data.pulledCount}
                      </div>
                    )}
                    {sync.data?.error && (
                      <div className="text-xs text-red-500">
                        An error occurred while syncing. We have been notified
                        and will promptly fix it.
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  {!showAreYouSure ? (
                    <Button
                      variant="link"
                      className="block h-auto p-0 text-[rgb(29,155,240)]"
                      onClick={() => {
                        setShowAreYouSure(true);
                      }}
                    >
                      Reset browsing history
                    </Button>
                  ) : (
                    <div className="space-x-2">
                      <span className="text-xs">{`Clear ${data?.tweetsWithContent.toLocaleString()} posts?`}</span>
                      {resetBrowsingHistory.isPending ? (
                        <span className="text-muted-foreground">
                          Deleting...
                        </span>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto p-0 text-[rgb(29,155,240)]"
                            onClick={() => {
                              resetBrowsingHistory.mutate();
                            }}
                          >
                            Yes
                          </Button>
                          <span>/</span>
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto p-0 text-[rgb(29,155,240)]"
                            onClick={() => setShowAreYouSure(false)}
                          >
                            No
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button type="submit">Done</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SettingsDialog;
