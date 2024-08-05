import { storage } from "wxt/storage";

import type { Theme } from "../entrypoints/content/components/theme-provider";
import type { Settings } from "../shared/settings";

export const settingsItemDefaultValue = {
  openaiApiKey: "",
  // sendUsageStatistics: false,
  displayScores: true,
  maxNumberOfResults: 10,
  hideResultsUnder: 0.2,
  cloudSyncEnabled: false,
};

export const settingsItem = storage.defineItem<Settings>("sync:settings", {
  defaultValue: settingsItemDefaultValue,
});

export const themeItem = storage.defineItem<Theme>("local:theme", {
  defaultValue: "rgb(255, 255, 255)",
});

export const lastSyncedAtItem = storage.defineItem<number | undefined>(
  "local:lastSyncedAt",
);

export const popupStateItem = storage.defineItem<{
  contentFilter?: "has-media" | "text-only";
  searchQuery?: string;
  nameFilter?: string;
}>("local:popupState", {
  defaultValue: {
    contentFilter: undefined,
    searchQuery: undefined,
    nameFilter: undefined,
  },
});

export const countItem = storage.defineItem<number>("local:count", {
  defaultValue: 0,
});
