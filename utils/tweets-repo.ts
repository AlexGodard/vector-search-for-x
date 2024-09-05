import { Document } from "@langchain/core/documents";
import { OpenAIEmbeddings } from "@langchain/openai";
import { defineProxyService } from "@webext-core/proxy-service";
import type { IDBPDatabase } from "idb";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import invariant from "tiny-invariant";
import type { SetRequired } from "type-fest";
import { z } from "zod";

import type { Settings } from "../shared/settings";
import type { Tweet } from "../shared/tweets";
import { deleteAllTweetsFromCloud } from "./get-last-synced-at";
import { countItem, lastSyncedAtItem, settingsItem } from "./storage";

export interface SearchOptions {
  q: string;
  nameFilter?: string;
  contentFilter?: "has-media" | "text-only";
  settings: Settings;
}

export interface TweetsRepo {
  createOrUpdate(tweet: Tweet): Promise<void>;
  createOrUpdateBatch(tweets: Tweet[]): Promise<void>;
  createEmbeddings(
    embeddingModel: "text-embedding-3-small" | "text-embedding-3-large",
  ): Promise<void>;
  delete(tweet: Tweet): Promise<void>;
  deleteAll(): Promise<void>;
  getOne(id: Tweet["tweetId"]): Promise<Tweet | undefined>;
  getOneOrThrow(id: Tweet["tweetId"]): Promise<Tweet>;
  getAll(): Promise<Tweet[]>;
  getCount(): Promise<number>;
  getMany(ids: Tweet["tweetId"][]): Promise<Tweet[]>;
  getMeta(): Promise<{
    count: number;
    tweetsWithContent: number;
    "text-embedding-3-large": number;
    "text-embedding-3-small": number;
    lastSyncedAt?: Date;
  }>;
  search({
    q,
    nameFilter,
    contentFilter,
    settings,
  }: SearchOptions): Promise<
    SetRequired<Tweet & { score: number }, "content" | "contentRaw">[]
  >;
}

function createTweetsRepo(db: Promise<IDBPDatabase>): TweetsRepo {
  return {
    getCount: async () => {
      const result = await (await db).count("tweets");
      return result;
    },
    async createOrUpdate(tweet) {
      const settings = await settingsItem.getValue();
      const existingTweet = await this.getOne(tweet.tweetId);
      const embeddingModel = settings.openaiEmbeddingModel;

      const saveWithEmbeddings = async () => {
        // We have the content but no embeddings, so we need to generate them
        const embeddings = new OpenAIEmbeddings({
          openAIApiKey: settings.openaiApiKey,
          modelName: embeddingModel,
          dimensions: 256,
        });
        invariant(tweet.content, "Tweet content is required");
        const documentRes = await embeddings.embedDocuments([tweet.content]);

        invariant(embeddingModel, "Embedding model is required");

        await (
          await db
        ).put("tweets", { ...tweet, [embeddingModel]: documentRes[0] });
      };

      if (!existingTweet) {
        if (embeddingModel) {
          await saveWithEmbeddings();
          //console.log("New tweet with embedding model set");
        } else {
          await (await db).put("tweets", tweet);
          //console.log("New tweet without embedding model set");
        }
        await countItem.setValue((await countItem.getValue()) + 1);
      }

      if (existingTweet) {
        if (embeddingModel && !existingTweet[embeddingModel]) {
          await saveWithEmbeddings();
          //console.log(
          //  "ExistingTweet with embedding model set, no embeddings for that specific model",
          //);
        } else if (embeddingModel && existingTweet.content !== tweet.content) {
          await saveWithEmbeddings();
          //console.log(
          //  "ExistingTweet with embedding model set, but content has changed",
          //);
        } else if (!embeddingModel) {
          await (await db).put("tweets", { ...existingTweet, ...tweet });
          //console.log("ExistingTweet without embedding model set");
        }
      }
    },
    async createOrUpdateBatch(tweets: Tweet[]) {
      const settings = await settingsItem.getValue();
      const embeddingModel = settings.openaiEmbeddingModel;

      // Get all existing tweets in one query
      const existingTweets = await this.getMany(tweets.map((t) => t.tweetId));
      const existingTweetsMap = new Map(
        existingTweets.filter(Boolean).map((t) => [t.tweetId, t]),
      );

      const tweetsToUpdate: Tweet[] = [];
      const tweetsNeedingEmbeddings: Tweet[] = [];
      let newTweetsCount = 0;

      for (const tweet of tweets) {
        const existingTweet = existingTweetsMap.get(tweet.tweetId);

        if (!existingTweet) {
          newTweetsCount++;
          if (embeddingModel && tweet.content) {
            tweetsNeedingEmbeddings.push(tweet);
          } else {
            tweetsToUpdate.push(tweet);
          }
        } else if (embeddingModel) {
          if (
            !existingTweet[embeddingModel] ||
            existingTweet.content !== tweet.content
          ) {
            tweetsNeedingEmbeddings.push(tweet);
          } else {
            tweetsToUpdate.push({ ...existingTweet, ...tweet });
          }
        } else {
          tweetsToUpdate.push({ ...existingTweet, ...tweet });
        }
      }

      // Generate embeddings in batch if needed
      if (tweetsNeedingEmbeddings.length > 0 && embeddingModel) {
        const embeddings = new OpenAIEmbeddings({
          openAIApiKey: settings.openaiApiKey,
          modelName: embeddingModel,
          dimensions: 256,
        });
        const contents = tweetsNeedingEmbeddings.map((t) => t.content!);
        const embeddingResults = await embeddings.embedDocuments(contents);

        tweetsNeedingEmbeddings.forEach((tweet, index) => {
          tweetsToUpdate.push({
            ...tweet,
            [embeddingModel]: embeddingResults[index],
          });
        });
      }

      // Perform batch update
      const dbInstance = await db;
      const tx = dbInstance.transaction("tweets", "readwrite");
      const store = tx.objectStore("tweets");

      await Promise.all([
        ...tweetsToUpdate.map((tweet) => store.put(tweet)),
        tx.done,
      ]);

      // Update count
      if (newTweetsCount > 0) {
        await countItem.setValue((await countItem.getValue()) + newTweetsCount);
      }
    },
    async createEmbeddings(
      embeddingModel: "text-embedding-3-small" | "text-embedding-3-large",
    ) {
      const settings = await settingsItem.getValue();
      const allTweets = await this.getAll();
      const allTweetsWithContent = allTweets.filter(
        (tweet): tweet is SetRequired<Tweet, "content" | "contentRaw"> =>
          Boolean(tweet.content),
      );
      const embeddings = new OpenAIEmbeddings({
        openAIApiKey: settings.openaiApiKey,
        modelName: embeddingModel,
        dimensions: 256,
      });
      const documentRes = await embeddings.embedDocuments(
        allTweetsWithContent.map((tweet) => tweet.content),
      );

      const tweetsToUpsert = allTweetsWithContent.map((tweet, i) => ({
        ...tweet,
        embeddingsUpdatedAt: new Date().toISOString(),
        [embeddingModel]: documentRes[i],
      }));

      await Promise.all(
        tweetsToUpsert.map(async (tweetToUpsert) => {
          return (await db).put("tweets", tweetToUpsert);
        }),
      );
    },
    async delete(tweet) {
      await (await db).delete("tweets", tweet.tweetId);
    },
    async deleteAll() {
      await (await db).clear("tweets");
      // Also delete everything on cloud
      await deleteAllTweetsFromCloud();
      await lastSyncedAtItem.setValue(new Date().toISOString());
      await countItem.setValue(0);
    },
    async getOne(id) {
      return (await (await db).get("tweets", id)) as Tweet;
    },
    async getOneOrThrow(id) {
      const tweet = await this.getOne(id);
      if (!tweet) {
        throw new Error(`Tweet with id ${id} not found`);
      }
      return tweet;
    },
    async getAll() {
      const start = performance.now();

      const tweets = (await (await db).getAll("tweets")) as Tweet[];

      const end = performance.now();
      console.log(`getAll took ${end - start} milliseconds`);
      console.log(`Retrieved ${tweets.length} tweets`);

      return tweets;
    },
    async getMany(ids: Tweet["tweetId"][]) {
      return Promise.all(
        ids.map(async (id) => (await (await db).get("tweets", id)) as Tweet),
      );
    },
    async getMeta() {
      console.log("Getting meta");
      const allTweets = await this.getAll();

      const tweetsWithContent = allTweets.filter((tweet) => tweet.content);
      const lastSyncedAt = await lastSyncedAtItem.getValue();
      const value = {
        count: allTweets.length,
        tweetsWithContent: tweetsWithContent.length,
        "text-embedding-3-large": tweetsWithContent.filter(
          (tweet) => tweet["text-embedding-3-large"],
        ).length,
        "text-embedding-3-small": tweetsWithContent.filter(
          (tweet) => tweet["text-embedding-3-small"],
        ).length,
        lastSyncedAt: lastSyncedAt ? new Date(lastSyncedAt) : undefined,
      };
      console.log(value);
      return value;
    },
    async search({ q, nameFilter, contentFilter, settings }: SearchOptions) {
      const startTotal = performance.now();

      const model = settings.openaiEmbeddingModel;
      invariant(model, "Model must be defined");

      const startGetAllAndFilter = performance.now();
      const allTweets = (await this.getAll()).filter(
        (
          tweet,
        ): tweet is SetRequired<
          Tweet,
          | "text-embedding-3-small"
          | "text-embedding-3-large"
          | "content"
          | "contentRaw"
        > => Boolean(tweet[model]),
      );
      const endGetAllAndFilter = performance.now();
      console.log(
        `getAll-and-filter took ${endGetAllAndFilter - startGetAllAndFilter} milliseconds`,
      );

      const embeddings = new OpenAIEmbeddings({
        openAIApiKey: settings.openaiApiKey,
        modelName: settings.openaiEmbeddingModel,
        dimensions: 256,
      });

      const startVectorStoreCreation = performance.now();
      const vectorStore = new MemoryVectorStore(embeddings);
      await vectorStore.addVectors(
        allTweets.map((tweet) => tweet[model]),
        allTweets.map(
          (tweet) =>
            new Document({
              pageContent: tweet.content,
              metadata: {
                tweetId: tweet.tweetId,
                hasMedia: tweet.mediaElements.length > 0 || tweet.embeddedLink,
                handle: tweet.handle,
                displayName: tweet.displayName,
              },
            }),
        ),
      );
      const endVectorStoreCreation = performance.now();
      console.log(
        `vectorStore-creation took ${endVectorStoreCreation - startVectorStoreCreation} milliseconds`,
      );

      let embeddedSearchTerm: number[];
      const startEmbedQuery = performance.now();
      try {
        embeddedSearchTerm = await embeddings.embedQuery(q);
      } catch (e) {
        console.error("Failed to embed query", e);
        throw e;
      }
      const endEmbedQuery = performance.now();
      console.log(
        `embedQuery took ${endEmbedQuery - startEmbedQuery} milliseconds`,
      );

      const startSimilaritySearch = performance.now();
      const relevantDocuments =
        await vectorStore.similaritySearchVectorWithScore(
          embeddedSearchTerm,
          settings.maxNumberOfResults,
          (document) => {
            const conditions = [];
            if (contentFilter === "has-media") {
              conditions.push(document.metadata.hasMedia);
            }
            if (contentFilter === "text-only") {
              conditions.push(!document.metadata.hasMedia);
            }
            if (nameFilter) {
              const cond =
                z
                  .string()
                  .parse(document.metadata.displayName)
                  .toLowerCase()
                  .includes(nameFilter.toLowerCase()) ||
                z
                  .string()
                  .parse(document.metadata.handle)
                  .toLowerCase()
                  .includes(nameFilter.toLowerCase());
              conditions.push(cond);
            }
            return conditions.every((condition) => condition);
          },
        );
      const endSimilaritySearch = performance.now();
      console.log(
        `similaritySearch took ${endSimilaritySearch - startSimilaritySearch} milliseconds`,
      );

      const startGetManyAndReorder = performance.now();
      const relevantTweets = (await this.getMany(
        relevantDocuments.map(([document]) =>
          z.string().parse(document.metadata.tweetId),
        ),
      )) as SetRequired<Tweet, "content" | "contentRaw">[];

      const result = relevantDocuments
        .map(([tweet, score]) => {
          const foundTweet = relevantTweets.find(
            (t) => t.tweetId === tweet.metadata.tweetId,
          );
          invariant(foundTweet, "Found tweet not in the list");
          return {
            ...foundTweet,
            score,
          };
        })
        .filter((tweet) => tweet.score >= settings.hideResultsUnder);
      const endGetManyAndReorder = performance.now();
      console.log(
        `getMany-and-reorder took ${endGetManyAndReorder - startGetManyAndReorder} milliseconds`,
      );

      const endTotal = performance.now();
      console.log(`search-total took ${endTotal - startTotal} milliseconds`);

      return result;
    },
  };
}

export const [registerTweetsRepo, getTweetsRepo] = defineProxyService(
  "tweets-repo",
  createTweetsRepo,
);
