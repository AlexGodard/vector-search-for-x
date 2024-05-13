import { z } from "zod";

export const settingsSchema = z.object({
  displayScores: z.boolean(),
  openaiApiKey: z.string(),
  openaiEmbeddingModel: z.string().optional(),
  maxNumberOfResults: z.number(),
  hideResultsUnder: z.number(),
  sendUsageStatistics: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;
