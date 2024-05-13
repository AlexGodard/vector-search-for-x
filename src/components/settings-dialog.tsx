import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { CheckIcon } from "@radix-ui/react-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import RecreateEmbeddings from "~components/recreate-embeddings";
import { Button } from "~components/ui/button";
import { Checkbox } from "~components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~components/ui/form";
import { Input } from "~components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~components/ui/select";
import { useSettings } from "~hooks/useSettings";
import { storage } from "~storage";
import { cn } from "~utils";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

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

const SettingsDialog = ({
  label = "Settings",
  settings,
}: {
  label?: string;
  settings: Record<string, string | number>;
}) => {
  const [open, setOpen] = useState(false);

  const [showAreYouSure, setShowAreYouSure] = useState(false);
  const [recreateEmbeddingsDialogOpen, setRecreateEmbeddingsDialogOpen] =
    useState<"text-embedding-3-small" | "text-embedding-3-large" | undefined>();
  const [, setSettings] = useSettings();
  // 1. Define your form.
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: settings,
  });

  const fetchTweetsWithoutEmbeddings = useQuery({
    queryKey: ["fetch-tweets-without-embeddings"],
    queryFn: () =>
      sendToBackground({
        name: "fetchTweetsWithoutEmbeddings",
      }),
  });

  useEffect(() => {
    if (open) {
      form.reset(settings);
    }
  }, [open]);

  useEffect(() => {
    void fetchTweetsWithoutEmbeddings.refetch();
  }, [open, recreateEmbeddingsDialogOpen]);
  const [numTokens, setNumTokens] = useStorage(
    {
      key: "numTokens",
      instance: storage,
    },
    (value) => value || 0,
  );

  const { data } = useQuery({
    queryKey: ["meta"],
    queryFn: () => sendToBackground({ name: "meta" }),
  });

  const client = useQueryClient();
  const resetBrowsingHistory = useMutation({
    mutationKey: ["reset-browsing-history"],
    mutationFn: () => sendToBackground({ name: "resetDatabase" }),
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
        form.clearErrors("openaiApiKey");
      }
    }
  }, [validateApiKey.isFetching, validateApiKey.isSuccess]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    await setSettings(values);
    setOpen(false);
  }

  return (
    <>
      <RecreateEmbeddings
        embeddingModel={recreateEmbeddingsDialogOpen}
        open={Boolean(recreateEmbeddingsDialogOpen)}
        onClose={(success) => {
          if (success) {
            form.setValue("openaiEmbeddingModel", recreateEmbeddingsDialogOpen);
          }
          setRecreateEmbeddingsDialogOpen(undefined);
        }}
        openaiApiKey={openaiApiKey}
      />
      <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
        <DialogTrigger asChild>
          <Button variant="link" className="h-auto p-0 text-[rgb(29,155,240)]">
            {label}
          </Button>
        </DialogTrigger>
        <DialogContent>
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

                  <FormField
                    disabled={Boolean(
                      form.getFieldState("openaiApiKey").error ||
                        !form.getValues("openaiApiKey") ||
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
                            onValueChange={async (
                              value:
                                | "text-embedding-3-small"
                                | "text-embedding-3-large",
                            ) => {
                              if (
                                fetchTweetsWithoutEmbeddings.data?.[value] > 0
                              ) {
                                setRecreateEmbeddingsDialogOpen(value);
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
                          {(Number(numTokens || 0) * 2e-8).toFixed(5)}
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
                      <span className="text-xs">{`Clear ${data.count.toLocaleString()} posts?`}</span>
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
