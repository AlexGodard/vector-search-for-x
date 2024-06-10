import { storage } from "wxt/storage";

import type { Theme } from "../entrypoints/content/components/theme-provider";
import type { Settings } from "../shared/settings";

export const settingsItemDefaultValue = {
  openaiApiKey: "",
  sendUsageStatistics: false,
  displayScores: true,
  maxNumberOfResults: 10,
  hideResultsUnder: 0.2,
};

export const settingsItem = storage.defineItem<Settings>("sync:settings", {
  defaultValue: settingsItemDefaultValue,
});

export const numTokensItem = storage.defineItem<number>("sync:numTokens", {
  defaultValue: 0,
});

export const themeItem = storage.defineItem<Theme>("local:theme", {
  defaultValue: "rgb(255, 255, 255)",
});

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
