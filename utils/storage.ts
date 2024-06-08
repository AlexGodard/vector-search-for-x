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

export interface CapturedElements {
  loadingElement?: string;
}

export const capturedElementsItemDefaultValue: CapturedElements = {
  loadingElement: undefined,
};

export const capturedElementsItem = storage.defineItem<CapturedElements>(
  "local:capturedElements",
  {
    defaultValue: capturedElementsItemDefaultValue,
  },
);

export const themeItem = storage.defineItem<Theme>("local:theme", {
  defaultValue: "rgb(255, 255, 255)",
});

let isLocked = false;
const queue: (() => void)[] = [];

const acquireLock = () => {
  return new Promise<void>((resolve) => {
    if (!isLocked) {
      isLocked = true;
      resolve();
    } else {
      queue.push(resolve);
    }
  });
};

const releaseLock = () => {
  if (queue.length > 0) {
    const nextResolve = queue.shift();
    if (nextResolve) {
      nextResolve();
    }
  } else {
    isLocked = false;
  }
};

export const setElement = async (element: Partial<CapturedElements>) => {
  await acquireLock();
  try {
    const currentValue = await capturedElementsItem.getValue();
    const newValue = {
      ...currentValue,
      ...element,
    };
    return capturedElementsItem.setValue(newValue);
  } finally {
    releaseLock();
  }
};
