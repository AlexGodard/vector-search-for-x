import { defineProxyService } from "@webext-core/proxy-service";
import {
  BlobReader,
  BlobWriter,
  TextWriter,
  ZipReader,
  ZipWriter,
} from "@zip.js/zip.js";
import invariant from "tiny-invariant";
import { z } from "zod";

import { axiomIngest } from "@acme/hooks/utils";
import { getErrorMessage } from "@acme/ts-utils";

import { sentry } from "../entrypoints/lib/sentry";
import type { Tweet } from "../shared/tweets";
import { tweetSchema } from "../shared/tweets";
import { getAuthToken } from "./get-last-synced-at";
import { countItem, lastSyncedAtItem } from "./storage";
import { getTweetsRepo } from "./tweets-repo";

async function syncToDrive(localTweets: Tweet[]) {
  try {
    const token = z.string().parse(await getAuthToken());

    // 1. Fetch existing file from Google Drive
    const listResponse = await fetch(
      "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='tweets.zip'&fields=files(id)",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
    const listResult = z
      .object({
        files: z.array(z.object({ id: z.string() })),
      })
      .parse(await listResponse.json());
    const existingFileId = listResult.files[0]?.id;

    let existingTweets: Tweet[] = [];
    if (existingFileId) {
      const fileResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files/${existingFileId}?alt=media`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      const fileContent = await fileResponse.blob();

      // 2. Unzip the file using zip.js
      const zipReader = new ZipReader(new BlobReader(fileContent));
      const entries = await zipReader.getEntries();
      const tweetsEntry = entries.find(
        (entry) => entry.filename === "tweets.json",
      );
      if (tweetsEntry?.getData) {
        const tweetsJson = await tweetsEntry.getData(new TextWriter());
        existingTweets = z.array(tweetSchema).parse(JSON.parse(tweetsJson));
      }
      await zipReader.close();
    }

    // 3. Combine existing tweets with local tweets and count pulled/pushed
    const existingTweetIds = new Set(
      existingTweets.map((tweet) => tweet.tweetId),
    );
    const localTweetIds = new Set(localTweets.map((tweet) => tweet.tweetId));

    const pulled = existingTweets.filter(
      (tweet) => !localTweetIds.has(tweet.tweetId),
    );
    const pulledCount = pulled.length;
    const pushed = localTweets.filter(
      (tweet) => !existingTweetIds.has(tweet.tweetId),
    );
    const pushedCount = pushed.length;

    const combinedTweets = [...existingTweets, ...localTweets];
    // Remove duplicates based on tweet ID
    const uniqueTweets = Array.from(
      new Map(combinedTweets.map((tweet) => [tweet.tweetId, tweet])).values(),
    );

    // 4. Create a new zip file using zip.js
    const zipWriter = new ZipWriter(new BlobWriter("application/zip"));
    await zipWriter.add(
      "tweets.json",
      new BlobReader(new Blob([JSON.stringify(uniqueTweets)])),
    );
    const zipContent = await zipWriter.close();

    // 5. Upload the new zip file
    let uploadUrl =
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
    let uploadMethod = "POST";
    const metadata = {
      name: "tweets.zip",
      mimeType: "application/zip",
    };

    if (existingFileId) {
      // If file exists, use update endpoint
      uploadUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`;
      uploadMethod = "PATCH";
    } else {
      // If creating a new file, specify the parent folder
      // @ts-expect-error Not sure
      metadata.parents = ["appDataFolder"];
    }

    const formData = new FormData();
    formData.append(
      "metadata",
      new Blob([JSON.stringify(metadata)], { type: "application/json" }),
    );
    formData.append("file", zipContent);

    const uploadResponse = await fetch(uploadUrl, {
      method: uploadMethod,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!uploadResponse.ok) {
      throw new Error("Failed to upload to Drive");
    }

    console.log("Data synced to Drive successfully", {
      combinedTweets: uniqueTweets,
      pulledCount,
      pushedCount,
    });
    return { combinedTweets: uniqueTweets, pulled, pushed };
  } catch (error) {
    console.error("Sync failed:", error);
    throw error;
  }
}

export interface DriveStorage {
  sync(): Promise<{
    success: boolean;
    tweets: Tweet[];
    pulledCount: number;
    pushedCount: number;
    lastSyncedAt?: Date;
    error?: string;
  }>;
  getLastSyncedAt(): Promise<Date | undefined>;
}

function createDriveStorage(): DriveStorage {
  const tweetsRepo = getTweetsRepo();

  return {
    async getLastSyncedAt() {
      const listResponse = await fetch(
        "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='tweets.zip'&fields=files(id,modifiedTime)",
        {
          headers: {
            Authorization: `Bearer ${z.string().parse(await getAuthToken())}`,
          },
        },
      );
      const listResult = z
        .object({
          files: z.array(
            z.object({ id: z.string(), modifiedTime: z.string().optional() }),
          ),
        })
        .parse(await listResponse.json());
      return listResult.files[0]?.modifiedTime
        ? new Date(listResult.files[0].modifiedTime)
        : undefined;
    },
    async sync() {
      try {
        const localTweets = await tweetsRepo.getAll();
        const t0 = performance.now();
        const { combinedTweets, pulled, pushed } =
          await syncToDrive(localTweets);
        console.log("Sync tookaa", performance.now() - t0, "ms");
        await Promise.all(
          pulled.map((tweet) => tweetsRepo.createOrUpdate(tweet)),
        );

        await lastSyncedAtItem.setValue(new Date().getTime());
        await countItem.setValue(combinedTweets.length);

        invariant(
          import.meta.env.VITE_AXIOM_DATASET,
          "AXIOM_DATASET is required",
        );
        invariant(import.meta.env.VITE_AXIOM_TOKEN, "AXIOM_TOKEN is required");
        void axiomIngest(
          {
            msg: "Synced successfully",
            pulledCount: pulled.length,
            pushedCount: pushed.length,
            tweets: combinedTweets.length,
            duration: performance.now() - t0,
          },
          {
            datasetName: import.meta.env.VITE_AXIOM_DATASET,
            token: import.meta.env.VITE_AXIOM_TOKEN,
            environment: import.meta.env.MODE,
          },
        );
        return {
          success: true,
          tweets: combinedTweets,
          pulledCount: pulled.length,
          pushedCount: pushed.length,
        };
      } catch (error) {
        const id = sentry.captureException(error);
        console.log("Sent this to sentry", error, id);

        return {
          success: false,
          tweets: [],
          pulledCount: 0,
          pushedCount: 0,
          error: getErrorMessage(error),
        };
      }
    },
  };
}

export const [registerDriveStorage, getDriveStorage] = defineProxyService(
  "drive-storage",
  createDriveStorage,
);
