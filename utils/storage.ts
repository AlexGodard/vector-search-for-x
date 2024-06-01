import { storage } from "wxt/storage";

import type { Settings } from "../shared/settings";

export const settingsItem = storage.defineItem<Settings>("sync:settings", {
  defaultValue: {
    openaiApiKey: "",
    sendUsageStatistics: false,
    displayScores: true,
    maxNumberOfResults: 10,
    hideResultsUnder: 0.2,
  },
});

export const numTokensItem = storage.defineItem<number>("sync:numTokens", {
  defaultValue: 0,
});

export interface CapturedElements {
  tweetWithoutPhotoElement?: string;
  tweetWithPhotoElement?: string;
  tweetWithVideoElement?: string;
  verifiedBadgeElement?: string;
  goldVerifiedBadgeElement?: string;
  silverVerifiedBadgeElement?: string;
  avatarElement?: string;
  loadingElement?: string;
}

export const capturedElementsItem = storage.defineItem<CapturedElements>(
  "local:capturedElements",
  {
    defaultValue: {
      tweetWithoutPhotoElement: undefined,
      tweetWithPhotoElement: undefined,
      verifiedBadgeElement: undefined,
      goldVerifiedBadgeElement: undefined,
      silverVerifiedBadgeElement: undefined,
      avatarElement: undefined,
      loadingElement: undefined,
      tweetWithVideoElement: undefined,
    },
  },
);

export const themeItem = storage.defineItem<string>("local:theme", {
  defaultValue: "rgb(255, 255, 255)",
});

export const setElement = async (element: Partial<CapturedElements>) => {
  return capturedElementsItem.setValue({
    ...(await capturedElementsItem.getValue()),
    ...element,
  });
};
