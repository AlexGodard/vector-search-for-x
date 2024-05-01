import type { Table } from "dexie";
import Dexie from "dexie";
import { root } from "postcss";
import qs from "qs";

export {};

class TweetDatabase extends Dexie {
  public tweets!: Table<any, string>; // id is number in this case

  public constructor() {
    super("TweetDatabase");
    this.version(1).stores({
      tweets: "tweetId",
    });
  }
}

export const db = new TweetDatabase();

// Watch for url changes
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  await sendMessageAsync(tabId, { type: "url-changed", url: tab.url });
});

export function sendMessageAsync(
  tabId: number,
  message: Record<string, any> | string,
) {
  return new Promise((resolve, reject) => {
    return chrome.tabs.sendMessage(tabId, message, function (response) {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}
