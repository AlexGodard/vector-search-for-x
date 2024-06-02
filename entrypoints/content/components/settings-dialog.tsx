import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import invariant from "tiny-invariant";
import { z } from "zod";

import { cn } from "@acme/ui";
import { Button } from "@acme/ui/button";
import { Checkbox } from "@acme/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import {
  numTokensItem,
  settingsItem,
  settingsItemDefaultValue,
} from "../../../utils/storage";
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
  sendUsageStatistics: z.boolean(),
});

const tweetsRepo = getTweetsRepo();

const SettingsDialog = ({
  label = "Settings",
  open,
  onClose,
}: {
  label?: string;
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

  const fetchTweetsWithoutEmbeddings = useQuery({
    queryKey: ["fetch-tweets-without-embeddings"],
    queryFn: () => tweetsRepo.getTweetsWithoutEmbeddings(),
  });

  useEffect(() => {
    if (open) {
      form.reset(settings.data);
    }
  }, [open]);

  useEffect(() => {
    void fetchTweetsWithoutEmbeddings.refetch();
  }, [open, pendingEmbeddingsModel]);
  const [numTokens, setNumTokens] = useStorage("numTokens", numTokensItem);

  const { data } = useQuery({
    queryKey: ["meta"],
    queryFn: () => tweetsRepo.getMeta(),
  });

  const client = useQueryClient();
  const resetBrowsingHistory = useMutation({
    mutationKey: ["reset-browsing-history"],
    mutationFn: () => tweetsRepo.deleteAll(),
    onSuccess: () => {
      return client.invalidateQueries();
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

  async function onSubmit(values: z.infer<typeof formSchema>) {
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vector Search Settings</DialogTitle>
          </DialogHeader>
          <button
            onClick={async () => {
              const newSettings = await setSettings(settingsItemDefaultValue, {
                replace: true,
              });
              form.reset(newSettings);
            }}
          >
            Reset Settings
          </button>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="space-y-4">
                <div className="space-y-2">
                  <FormField
                    control={form.control}
                    name="openaiApiKey"
                    render={({ field, fieldState }) => (
                      <FormItem>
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
                                console.log(
                                  "This stuff is fire",
                                  e.target.value,
                                );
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
                  OPENAI_API_KEY_REMOVED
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
                              invariant(
                                fetchTweetsWithoutEmbeddings.data,
                                "Data is required",
                              );
                              if (
                                fetchTweetsWithoutEmbeddings.data[value] > 0
                              ) {
                                setPendingEmbeddingsModel(value);
                                field.onChange(field.value);
                              } else {
                                field.onChange(value);
                              }
                            }}
                            value={field.value || ""}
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
                          {(Number(numTokens.data ?? 0) * 2e-8).toFixed(5)}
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
                    <FormField
                      control={form.control}
                      name="sendUsageStatistics"
                      render={({ field }) => (
                        <div>
                          <FormItem className="flex h-8 flex-row items-center justify-between space-y-0">
                            <FormLabel>
                              Send anonymous usage statistics / crash reports
                            </FormLabel>
                            <FormControl className="">
                              <Checkbox
                                onCheckedChange={field.onChange}
                                checked={field.value}
                              />
                            </FormControl>
                          </FormItem>
                          <div className="text-xs text-muted-foreground">
                            This will help us make the extension better.
                          </div>
                        </div>
                      )}
                    />
                  </div>
                </div>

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
                      <Button
                        variant="link"
                        className="h-auto p-0 text-[rgb(29,155,240)]"
                        onClick={() => {
                          resetBrowsingHistory.mutate();
                          void setNumTokens(0);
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
