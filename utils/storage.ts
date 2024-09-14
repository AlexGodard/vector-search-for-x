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
  showOriginalThumbnailSizes: false,
  tweetsMigrated: true,
  tweetsMigrated2: true,
  tweetsMigrated3: true,
};

export const settingsItem = storage.defineItem<Settings>("sync:settings", {
  fallback: settingsItemDefaultValue,
  version: 2,
  migrations: {
    2: (settingsV1: Omit<Settings, "showOriginalThumbnailSizes">): Settings => {
      return { ...settingsV1, showOriginalThumbnailSizes: false };
    },
    3: (settingsV2: Omit<Settings, "tweetsMigrated">): Settings => {
      return { ...settingsV2, tweetsMigrated: false };
    },
    4: (settingsV3: Omit<Settings, "tweetsMigrated2">): Settings => {
      return { ...settingsV3, tweetsMigrated2: false };
    },
    5: (settingsV4: Omit<Settings, "tweetsMigrated3">): Settings => {
      return { ...settingsV4, tweetsMigrated3: false };
    },
  },
});

export const themeItem = storage.defineItem<Theme>("local:theme", {
  fallback: "rgb(0, 0, 0)",
});

export const lastSyncedAtItem = storage.defineItem<string | undefined>(
  "local:lastSyncedAt",
);

export const popupStateItem = storage.defineItem<{
  contentFilter?: "has-media" | "text-only";
  searchQuery?: string;
  nameFilter?: string;
}>("local:popupState", {
  fallback: {
    contentFilter: undefined,
    searchQuery: undefined,
    nameFilter: undefined,
  },
});

export const countItem = storage.defineItem<number>("local:count", {
  fallback: 0,
});

export const lastSyncedAtByBucketItem = storage.defineItem<
  Record<string, string>
>("local:lastSyncedAtByBucket", {
  fallback: {},
});
