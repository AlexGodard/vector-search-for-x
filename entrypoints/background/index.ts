import { defineBackground } from "wxt/sandbox";

import { logEvent } from "@/lib/log-event";

import {
  getDriveStorage,
  registerDriveStorage,
} from "../../utils/drive-storage";
import { openExtensionDatabase } from "../../utils/idb";
import { settingsItem } from "../../utils/storage";
import { getTweetsRepo, registerTweetsRepo } from "../../utils/tweets-repo";

export default defineBackground(() => {
  const idb = openExtensionDatabase();
  registerTweetsRepo(idb);
  registerDriveStorage();

  void settingsItem.getValue().then(async (value) => {
    if (value.cloudSyncEnabled) {
      const driveStorage = getDriveStorage();
      void driveStorage.sync();
    }
    if (!value.tweetsMigrated) {
      const tweetsRepo = getTweetsRepo();
      const allTweets = await tweetsRepo.getAll();

      function normalizeL2(x: number[]) {
        const norm = Math.sqrt(x.reduce((sum, val) => sum + val * val, 0));
        return norm === 0 ? x : x.map((val) => val / norm);
      }

      const newTweets = allTweets.map((tweet) => {
        return {
          ...tweet,
          ...(tweet["text-embedding-3-large"]?.length === 3072
            ? {
                "text-embedding-3-large": normalizeL2(
                  tweet["text-embedding-3-large"],
                ),
              }
            : {}),
          ...(tweet["text-embedding-3-small"]?.length === 1024
            ? {
                "text-embedding-3-small": normalizeL2(
                  tweet["text-embedding-3-small"],
                ),
              }
            : {}),
        };
      });
      await tweetsRepo.createOrUpdateBatch(newTweets);
      await settingsItem.setValue({ ...value, tweetsMigrated: true });
      logEvent({
        msg: "Migrated tweets",
        tweets: newTweets.length,
      });
    }
    if (!value.tweetsMigrated2) {
      const tweetsRepo = getTweetsRepo();
      const allTweets = await tweetsRepo.getAll();

      const newTweets = allTweets.map((tweet) => {
        return {
          ...tweet,
          savedAt: tweet.savedAt ?? new Date().toISOString(),
        };
      });
      await tweetsRepo.createOrUpdateBatch(newTweets);
      await settingsItem.setValue({ ...value, tweetsMigrated2: true });
      logEvent({
        msg: "Migrated tweets 2",
        tweets: newTweets.length,
      });
    }
    if (!value.tweetsMigrated3) {
      const tweetsRepo = getTweetsRepo();
      const allTweets = await tweetsRepo.getAll();

      const newTweets = allTweets.map((tweet) => {
        return {
          ...tweet,
          embeddingsUpdatedAt:
            tweet.embeddingsUpdatedAt ?? new Date().toISOString(),
        };
      });
      await tweetsRepo.createOrUpdateBatch(newTweets);
      await settingsItem.setValue({ ...value, tweetsMigrated3: true });
      logEvent({
        msg: "Migrated tweets 3",
        tweets: newTweets.length,
      });
    }
  });
});
