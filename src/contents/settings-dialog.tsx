import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { sendToBackground } from "@plasmohq/messaging";
import { useStorage } from "@plasmohq/storage/dist/hook";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { RecreateEmbeddings } from "~contents/recreate-embeddings";
import { useSettings } from "~hooks/useSettings";
import { storage } from "~storage";
import { useForm } from "react-hook-form";
import { z } from "zod";

const formSchema = z.object({
  displayScores: z.boolean(),
  openaiApiKey: z.string(),
  openaiEmbeddingModel: z.string(),
  maxNumberOfResults: z.number(),
  hideResultsUnder: z.number(),
  sendUsageStatistics: z.boolean(),
});

export const SettingsDialog = ({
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

  useEffect(() => {
    if (open) {
      form.reset(settings);
    }
  }, [open]);

  const otherModel =
    form.getValues().openaiEmbeddingModel === "text-embedding-3-small"
      ? "text-embedding-3-large"
      : "text-embedding-3-small";

  const fetchTweetsWithoutEmbeddingsForOtherModel = useQuery({
    queryKey: ["fetch-tweets-without-embeddings", otherModel],
    queryFn: () =>
      sendToBackground({
        name: "fetchTweetsWithoutEmbeddings",
        body: { otherModel },
      }),
  });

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

  // 2. Define a submit handler.
  async function onSubmit(values: z.infer<typeof formSchema>) {
    await setSettings(values);
    setOpen(false);
    throw new Error("Oh nooooooo lol");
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
        missingEmbeddingsOnOtherModel={
          fetchTweetsWithoutEmbeddingsForOtherModel.data?.count
        }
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
                    render={({ field }) => (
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
                          <Input
                            type="password"
                            placeholder="sk-proj-..."
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="openaiEmbeddingModel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Embedding Model</FormLabel>
                        <FormControl>
                          <Select
                            onValueChange={async (
                              value:
                                | "text-embedding-3-small"
                                | "text-embedding-3-large",
                            ) => {
                              console.log(
                                fetchTweetsWithoutEmbeddingsForOtherModel.data
                                  .count,
                              );
                              if (
                                fetchTweetsWithoutEmbeddingsForOtherModel.data
                                  .count > 0
                              ) {
                                setRecreateEmbeddingsDialogOpen(value);
                              } else {
                                field.onChange(value);
                              }
                            }}
                            value={field.value}
                          >
                            <SelectTrigger className="w-[260px]">
                              <SelectValue placeholder="Select an embedding model" />
                            </SelectTrigger>
                            <SelectContent id={"openaiEmbeddingModel"}>
                              <SelectGroup>
                                <SelectLabel>Embedding Model</SelectLabel>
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
