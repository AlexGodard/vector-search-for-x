import { defineProxyService } from "@webext-core/proxy-service";
import {
  BlobReader,
  BlobWriter,
  TextWriter,
  ZipReader,
  ZipWriter,
} from "@zip.js/zip.js";
import {
  addMinutes,
  format,
  isAfter,
  isSameDay,
  max,
  parseISO,
  subDays,
} from "date-fns";
import invariant from "tiny-invariant";
import { z } from "zod";

import { axiomIngest } from "@acme/hooks/utils";
import { getErrorMessage } from "@acme/ts-utils";

import { sentry } from "../entrypoints/lib/sentry";
import { tweetSchema } from "../shared/tweets";
import type { Tweet } from "../shared/tweets";
import { getAuthToken } from "./get-last-synced-at";
import {
  countItem,
  lastSyncedAtByBucketItem,
  lastSyncedAtItem,
} from "./storage";
import { getTweetsRepo } from "./tweets-repo";

function formatDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function logPerformance(label: string, startTime: number) {
  console.log(`${label} took ${(performance.now() - startTime).toFixed(2)}ms`);
}

async function syncToDrive(localTweets: Tweet[]) {
  const overallStartTime = performance.now();

  const token = z.string().parse(await getAuthToken());
  const today = formatDate(new Date());

  console.log("Fetching list of existing daily bucket files from Google Drive");
  const listStartTime = performance.now();
  const listResponse = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime)",
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const listResult = z
    .object({
      files: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          modifiedTime: z.string(),
        }),
      ),
    })
    .parse(await listResponse.json());
  logPerformance("Fetching file list", listStartTime);

  const remoteBuckets = new Map(
    listResult.files
      .filter((file) => file.name.startsWith("tweets_"))
      .map((file) => [
        file.name.replace("tweets_", "").replace(".zip", ""),
        parseISO(file.modifiedTime),
      ]),
  );

  const bucketsToSync = new Map<string, string>();

  // Compare local tweets with sync cache and remote buckets
  const localBuckets = new Map<string, Date>();
  for (const tweet of localTweets) {
    const bucketDate = formatDate(
      parseISO(tweet.savedAt ?? new Date().toISOString()),
    );
    const lastUpdateTime = max([
      parseISO(tweet.savedAt ?? new Date().toISOString()),
      parseISO(tweet.embeddingsUpdatedAt ?? new Date().toISOString()),
    ]);
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    const currentLatest = localBuckets.get(bucketDate) || new Date(0);
    if (isAfter(lastUpdateTime, currentLatest)) {
      localBuckets.set(bucketDate, lastUpdateTime);
    }
  }

  let syncCache = await lastSyncedAtByBucketItem.getValue();

  for (const [bucketDate, latestUpdateTime] of localBuckets) {
    const lastSyncTime = syncCache[bucketDate]
      ? parseISO(syncCache[bucketDate])
      : null;
    const remoteModifiedTime = remoteBuckets.get(bucketDate);

    if (!lastSyncTime) {
      bucketsToSync.set(bucketDate, "No previous sync record");
    } else if (!remoteModifiedTime) {
      bucketsToSync.set(bucketDate, "No remote bucket found");
    } else if (isAfter(latestUpdateTime, lastSyncTime)) {
      bucketsToSync.set(
        bucketDate,
        "Local tweets or embeddings are newer than last sync",
      );
    }
  }

  // Check for remote buckets not in local
  for (const [bucketDate, remoteModifiedTime] of remoteBuckets) {
    const lastSyncTime = syncCache[bucketDate]
      ? parseISO(syncCache[bucketDate])
      : null;
    if (!lastSyncTime) {
      bucketsToSync.set(bucketDate, "Remote bucket not synced before");
    } else if (isAfter(remoteModifiedTime, lastSyncTime)) {
      bucketsToSync.set(
        bucketDate,
        "Remote bucket modified since last sync (remote: " +
          remoteModifiedTime.toISOString() +
          ", local: " +
          lastSyncTime.toISOString() +
          ")",
      );
    }
  }

  // Always sync today's bucket
  bucketsToSync.set(today, "Today's bucket (always synced)");

  console.log("Buckets to sync...", Object.fromEntries(bucketsToSync));

  const combinedTweets: Tweet[] = [];
  const pulled: Tweet[] = [];
  const pushed: Tweet[] = [];

  for (const [bucketDate, syncReason] of bucketsToSync) {
    syncCache = await lastSyncedAtByBucketItem.getValue();
    const bucketStartTime = performance.now();
    console.log(`Syncing bucket for ${bucketDate}. Reason: ${syncReason}`);

    const localBucketTweets = localTweets.filter((tweet) => {
      return isSameDay(
        parseISO(tweet.savedAt ?? new Date().toISOString()),
        parseISO(bucketDate),
      );
    });
    const remoteBucketFile = listResult.files.find(
      (file) => file.name === `tweets_${bucketDate}.zip`,
    );

    let remoteBucketTweets: Tweet[] = [];
    if (remoteBucketFile) {
      const fetchStartTime = performance.now();
      const fileResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files/${remoteBucketFile.id}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const fileContent = await fileResponse.blob();
      logPerformance("Fetching remote bucket file", fetchStartTime);

      const unzipStartTime = performance.now();
      const zipReader = new ZipReader(new BlobReader(fileContent));
      const entries = await zipReader.getEntries();
      const tweetsEntry = entries.find(
        (entry) => entry.filename === "tweets.json",
      );
      if (tweetsEntry?.getData) {
        const tweetsJson = await tweetsEntry.getData(new TextWriter());
        remoteBucketTweets = z.array(tweetSchema).parse(JSON.parse(tweetsJson));
      }
      await zipReader.close();
      logPerformance("Unzipping remote bucket file", unzipStartTime);
    } else {
      console.log("No remote bucket file found for this date");
    }

    const mergedBucketTweets = mergeTweets(
      localBucketTweets,
      remoteBucketTweets,
    );

    combinedTweets.push(...mergedBucketTweets);

    const newPulled = remoteBucketTweets.filter(
      (tweet) => !localBucketTweets.some((t) => t.tweetId === tweet.tweetId),
    );
    const newPushed = localBucketTweets.filter(
      (tweet) => !remoteBucketTweets.some((t) => t.tweetId === tweet.tweetId),
    );
    pulled.push(...newPulled);
    pushed.push(...newPushed);

    await updateBucketFile(
      bucketDate,
      mergedBucketTweets,
      token,
      remoteBucketFile?.id,
    );
    await lastSyncedAtByBucketItem.setValue({
      ...syncCache,
      [bucketDate]: new Date().toISOString(),
    });

    logPerformance(`Processing bucket for ${bucketDate}`, bucketStartTime);
  }

  logPerformance(
    `Total combined tweets: ${combinedTweets.length}, Total pulled: ${pulled.length}, Total pushed: ${pushed.length}`,
    overallStartTime,
  );

  return { combinedTweets, pulled, pushed };
}

function mergeTweets(localTweets: Tweet[], remoteTweets: Tweet[]): Tweet[] {
  const mergedMap = new Map<string, Tweet>();

  for (const tweet of remoteTweets) {
    mergedMap.set(tweet.tweetId, tweet);
  }

  for (const localTweet of localTweets) {
    const existingTweet = mergedMap.get(localTweet.tweetId);
    if (!existingTweet) {
      mergedMap.set(localTweet.tweetId, localTweet);
    } else {
      const mergedTweet = { ...existingTweet };
      invariant(localTweet.savedAt, "Saved at is required");
      invariant(existingTweet.savedAt, "Saved at is required");
      if (
        isAfter(parseISO(localTweet.savedAt), parseISO(existingTweet.savedAt))
      ) {
        Object.assign(mergedTweet, localTweet);
      }
      // Merge embeddings
      if (
        localTweet["text-embedding-3-large"] &&
        !mergedTweet["text-embedding-3-large"]
      ) {
        mergedTweet["text-embedding-3-large"] =
          localTweet["text-embedding-3-large"];
      }
      if (
        localTweet["text-embedding-3-small"] &&
        !mergedTweet["text-embedding-3-small"]
      ) {
        mergedTweet["text-embedding-3-small"] =
          localTweet["text-embedding-3-small"];
      }
      mergedMap.set(localTweet.tweetId, mergedTweet);
    }
  }

  return Array.from(mergedMap.values());
}
async function updateBucketFile(
  bucketDate: string,
  tweets: Tweet[],
  token: string,
  existingFileId?: string,
) {
  const zipStartTime = performance.now();
  const zipWriter = new ZipWriter(new BlobWriter("application/zip"));
  await zipWriter.add(
    "tweets.json",
    new BlobReader(new Blob([JSON.stringify(tweets)])),
  );
  const zipContent = await zipWriter.close();
  logPerformance(
    `Creating zip file (${Number(zipContent.size / 1024 / 1024).toFixed(2)} MB)`,
    zipStartTime,
  );

  const metadata = {
    name: `tweets_${bucketDate}.zip`,
    mimeType: "application/zip",
  };

  let uploadUrl =
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
  let uploadMethod = "POST";

  if (existingFileId) {
    uploadUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`;
    uploadMethod = "PATCH";
  } else {
    console.log("Creating new file in appDataFolder");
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
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!uploadResponse.ok) {
    console.error(
      `Failed to upload bucket ${bucketDate} to Drive. Status: ${uploadResponse.status}`,
    );
    throw new Error(`Failed to upload bucket ${bucketDate} to Drive`);
  }
}

async function generateAndStoreFakeTweets(
  count = 0,
  numberOfDays = 3,
): Promise<void> {
  const tweetsRepo = getTweetsRepo();
  await tweetsRepo.deleteAll();
  const endDate = new Date();
  const startDate = subDays(endDate, numberOfDays);

  console.log(`Generating and storing ${count} fake tweets...`);
  const batchSize = 100;
  for (let i = 0; i < count; i += batchSize) {
    const batch = [];
    for (let j = 0; j < batchSize && i + j < count; j++) {
      const newSavedAt = addMinutes(
        startDate,
        Math.random() * numberOfDays * 24 * 60,
      ).toISOString();
      const tweet: Tweet = {
        ...{
          href: "/iamyesyouareno/status/1830668373455438047",
          tweetId: "1830668373455438047",
          avatarUrl:
            "https://pbs.twimg.com/profile_images/1342191297805889537/qVxvrLhq_normal.jpg",
          handle: "iamyesyouareno",
          displayName: "iamyesyouareno",
          displayNameRaw:
            '<div><div><a href="/iamyesyouareno" role="link"><div><div dir="ltr" style="text-overflow: unset; color: rgb(231, 233, 234);"><span style="text-overflow: unset;"><span style="text-overflow: unset;">iamyesyouareno</span></span></div><div dir="ltr" style="text-overflow: unset; color: rgb(231, 233, 234);"><span style="text-overflow: unset;"><svg viewBox="0 0 22 22" aria-label="Verified account" role="img" class="r-4qtqp9 r-yyyyoo r-1xvli5t r-bnwqim r-lrvibr r-m6rgpd r-1cvl2hr r-f9ja8p r-og9te1 r-3t4u6i" data-testid="icon-verified"><g><path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z"></path></g></svg></span></div></div></a></div></div>',
          verified: true,
          silverVerified: false,
          goldVerified: false,
          isProtected: false,
          timestamp: "2024-09-02T18:05:27.000Z",
          content:
            "“Man”\n\nWhy not release a name and photo of the murderer? \n\nOh, of course.",
          contentRaw:
            '<span style="text-overflow: unset;">“Man”\n\nWhy not release a name and photo of the murderer? \n\nOh, of course.</span>',
          interactions: {
            replies: 283,
            likes: 12630,
            bookmarks: 379,
            views: 384711,
            retweets: 1266,
          },
          mediaElements: [],
          socialContext: "",
          isLongTweet: false,
          isAd: false,
          "text-embedding-3-large": [
            0.048777986, -0.014328534, -0.017870745, 0.008550665, -0.0051645148,
            0.058301307, -0.007933682, 0.000030707404, 0.010510495, 0.03246059,
            0.022356577, 0.033854246, -0.019990264, 0.013065532, -0.020991955,
            -0.015562501, -0.07049581, 0.011621065, -0.020237058, -0.029092586,
            -0.0058323084, -0.042390395, -0.028932896, -0.015606052,
            0.040445082, -0.011483151, -0.004787066, 0.0015070728, 0.014379344,
            0.05426551, 0.010089494, 0.03368004, -0.026087513, 0.01742071,
            0.0044350224, 0.001733905, -0.052668612, 0.046513297, 0.031560518,
            0.026958548, 0.030108793, -0.019133747, -0.043580808, 0.001300202,
            0.009646718, 0.0017565882, -0.0237212, 0.019409575, -0.039574046,
            0.011141996, -0.015577018, -0.01488019, -0.018625641, 0.010401616,
            -0.00016399965, -0.036351215, 0.009878994, -0.07310891,
            0.00038493416, -0.024519648, 0.013704292, -0.029136136, 0.01938054,
            -0.0044241343, 0.051797576, 0.0042281514, 0.030079758,
            -0.0014118033, -0.02440351, -0.0120711, -0.011562996, 0.03986439,
            0.040648323, 0.020193506, 0.026319789, -0.017928815, 0.031125002,
            -0.01954023, 0.017464262, -0.008057078, 0.019917678, -0.049416747,
            -0.009545097, 0.023967993, 0.011316203, -0.027829584, -0.023605062,
            -0.05992724, 0.0049794195, 0.030399138, 0.05182661, 0.009545097,
            -0.012397738, 0.0058758603, 0.010336287, 0.03388328, 0.015054396,
            -0.011708168, 0.022690475, -0.04822633, 0.0049903076, 0.033999417,
            -0.027248893, 0.043406602, 0.02398251, -0.033070315, -0.010626633,
            -0.0045293844, -0.020846782, 0.092620105, 0.020004781, 0.008942631,
            -0.060275655, -0.004278962, -0.03246059, -0.012034807, 0.0006877551,
            0.014938259, -0.0011777126, -0.046193916, -0.03611894, -0.056849584,
            0.022792095, -0.00044413737, -0.006362188, 0.01832078, -0.020033816,
            0.0017112218, -0.0030087018, -0.04494543, -0.03240252, 0.009653976,
            -0.020004781, -0.016506122, -0.009218459, -0.010837133, 0.03652542,
            0.019104712, -0.024664821, 0.008274837, -0.029440999, 0.012484842,
            -0.031618588, 0.03260576, -0.0091240965, 0.026377859, 0.019351505,
            -0.00035567282, -0.031386312, 0.04436474, -0.008666803, -0.03277997,
            -0.02012092, 0.001082443, 0.012753411, -0.009465252, -0.005578256,
            -0.008006268, -0.038935285, 0.003694642, -0.055194616, -0.026973065,
            0.037251282, 0.02811993, -0.014517258, -0.017391676, 0.019409575,
            -0.023285681, -0.0049213506, 0.020774197, -0.035015628,
            0.0058577135, 0.029876517, -0.040154736, -0.014894707, 0.0077957674,
            -0.0041954876, 0.010387098, -0.012586462, 0.026247203, -0.017623952,
            0.02440351, -0.0014172473, 0.0008265764, -0.0077739917,
            0.0035041033, -0.015881881, 0.000059146485, 0.020832265,
            -0.009457993, 0.031095967, -0.016230294, -0.023387304, -0.030776586,
            0.055659167, -0.006899327, 0.016665813, -0.022385612, 0.014248689,
            -0.017478779, 0.005872231, -0.044916395, -0.007476388,
            -0.0062896023, -0.013159894, -0.023111476, -0.032112174,
            0.027887654, 0.011410565, -0.0055238167, -0.02996362, 0.019162782,
            0.0017584029, 0.0450035, 0.041548394, 0.02118068, -0.02266144,
            0.024171235, 0.056936685, -0.010561305, 0.007926423, -0.021006472,
            -0.01043065, 0.0037563406, 0.003299047, -0.0018999461, 0.029629724,
            0.013544601, 0.0048052124, -0.023909925, -0.046426192,
            -0.0038361854, 0.009878994, 0.026450444, 0.0126082385, 0.029179689,
            0.007650595, 0.02282113, 0.037512597, -0.016172225, -0.044016328,
            0.00852163, 0.005502041, -0.011758979, 0.03260576, 0.03638025,
            -0.04874895, -0.08321293, -0.013987378, 0.0039777285, 0.040009562,
            -0.030370103, 0.03344776, -0.049474817, -0.01096053, 0.020512886,
          ],
        },
        tweetId: crypto.randomUUID(),
        savedAt: newSavedAt,
        embeddingsUpdatedAt: newSavedAt,
      };
      console.log("Pushing");
      batch.push(tweet);
    }
    await tweetsRepo.createOrUpdateBatch(batch);
    // await Promise.all(batch.map((tweet) => tweetsRepo.createOrUpdate(tweet)));
    console.log(`Stored ${i + batch.length} tweets`);
  }
  console.log(`Finished generating and storing ${count} fake tweets.`);
  console.log(await tweetsRepo.getAll());
}

function createDriveStorage() {
  const tweetsRepo = getTweetsRepo();
  return {
    generateAndStoreFakeTweets,
    async sync() {
      try {
        // await generateAndStoreFakeTweets(100);
        const localTweets = await tweetsRepo.getAll();
        const t0 = performance.now();
        const { combinedTweets, pulled, pushed } =
          await syncToDrive(localTweets);
        await tweetsRepo.createOrUpdateBatch(pulled);
        //await Promise.all(
        //  pulled.map((tweet) => tweetsRepo.createOrUpdate(tweet)),
        //);

        await lastSyncedAtItem.setValue(new Date().toISOString());
        await countItem.setValue(await tweetsRepo.getCount());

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
            app: "vector-search-for-x",
            datasetName: import.meta.env.VITE_AXIOM_DATASET,
            token: import.meta.env.VITE_AXIOM_TOKEN,
            environment: import.meta.env.MODE,
          },
        );
        return {
          success: true,
          tweets: combinedTweets.length,
          pulledCount: pulled.length,
          pushedCount: pushed.length,
        };
      } catch (error) {
        if (import.meta.env.MODE === "development") {
          console.error(error);
        }
        sentry.captureException(error);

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
