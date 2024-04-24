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
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url && tab.url?.startsWith("https://www.youtube.com/watch")) {
  }
});
