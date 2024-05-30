import { settingsSchema } from "~shared/settings";
import { storage } from "~storage";
import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { z } from "zod";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export async function getSettings() {
  const settings = await storage.get("settings");
  return settingsSchema.parse(settings);
}
