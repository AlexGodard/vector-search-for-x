import type { IDBPDatabase } from "idb";
import { openDB } from "idb";

export function openExtensionDatabase(): Promise<IDBPDatabase> {
  return openDB("tweets", 1, {
    upgrade(database) {
      database.createObjectStore("tweets", { keyPath: "tweetId" });
    },
  });
}
