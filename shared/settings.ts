import { z } from "zod";

export const settingsSchema = z.object({
  displayScores: z.boolean(),
  openaiApiKey: z.string(),
  openaiEmbeddingModel: z
    .enum(["text-embedding-3-small", "text-embedding-3-large"])
    .optional(),
  maxNumberOfResults: z.number(),
  hideResultsUnder: z.number(),
  // sendUsageStatistics: z.boolean(),
  cloudSyncEnabled: z.boolean(),
  showOriginalThumbnailSizes: z.boolean(),
  tweetsMigrated: z.boolean(),
  tweetsMigrated2: z.boolean(),
  tweetsMigrated3: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;
