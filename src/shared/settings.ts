import { z } from "zod";

export const settingsSchema = z.object({
  displayScores: z.boolean(),
  openaiApiKey: z.string(),
  openaiEmbeddingModel: z.string(),
  maxNumberOfResults: z.number(),
  hideResultsUnder: z.number(),
  sendUsageStatistics: z.boolean(),
});

export const Settings = z.infer<typeof settingsSchema>;
