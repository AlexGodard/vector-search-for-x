import { Document } from "@langchain/core/documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda } from "@langchain/core/runnables";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import Dexie from "dexie";
import type { Table } from "dexie";
import { ScoreThresholdRetriever } from "langchain/dist/retrievers/score_threshold";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import qs from "qs";
import { z } from "zod";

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

const lastRetrievedResults = {};
console.log("Yooooooooooooo", chrome.tabs);
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.title) {
    lastRetrievedResults[tabId] = null;
  }
  if (changeInfo.status === "complete") {
    const query = qs.parse(new URL(tab.url).search, {
      ignoreQueryPrefix: true,
      strictNullHandling: true,
    });
    const searchQuery = query?.q;
    const selectedTab = query?.f;

    if (searchQuery) {
      await sendMessageAsync(tabId, { type: "navigated-to-search" });
      if (selectedTab === "seen") {
        if (lastRetrievedResults[tabId] !== searchQuery) {
          await sendMessageAsync(tabId, { type: "show-custom-ui" });
        }
        lastRetrievedResults[tabId] = searchQuery;
      } else {
        // Clear the cache
        lastRetrievedResults[tabId] = null;
      }
    }
  }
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
