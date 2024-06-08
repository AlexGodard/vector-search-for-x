import { Document } from "@langchain/core/documents";
import { OpenAIEmbeddings } from "@langchain/openai";
import { defineProxyService } from "@webext-core/proxy-service";
import type { IDBPDatabase } from "idb";
import { getEncoding } from "js-tiktoken";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import invariant from "tiny-invariant";
import type { SetRequired } from "type-fest";
import { z } from "zod";

import type { Settings } from "../shared/settings";
import type { Tweet } from "../shared/tweets";
import { numTokensItem, settingsItem } from "./storage";

export interface SearchOptions {
  q: string;
  nameFilter?: string;
  contentFilter?: "has-media" | "text-only";
  settings: Settings;
}

export interface TweetsRepo {
  createOrUpdate(tweet: Tweet): Promise<void>;
  createEmbeddings(
    embeddingModel: "text-embedding-3-small" | "text-embedding-3-large",
  ): Promise<void>;
  delete(tweet: Tweet): Promise<void>;
  deleteAll(): Promise<void>;
  getOne(id: Tweet["tweetId"]): Promise<Tweet | undefined>;
  getOneOrThrow(id: Tweet["tweetId"]): Promise<Tweet>;
  getAll(): Promise<Tweet[]>;
  getMany(ids: Tweet["tweetId"][]): Promise<Tweet[]>;
  getTweetsWithoutEmbeddings(): Promise<{
    "text-embedding-3-large": number;
    "text-embedding-3-small": number;
  }>;
  getMeta(): Promise<{
    count: number;
    tweetsWithContent: number;
    countWithLargeEmbeddings: number;
    countWithSmallEmbeddings: number;
  }>;
  search({
    q,
    nameFilter,
    contentFilter,
    settings,
  }: SearchOptions): Promise<SetRequired<Tweet, "content" | "contentRaw">[]>;
}

function createTweetsRepo(db: Promise<IDBPDatabase>): TweetsRepo {
  return {
    async createOrUpdate(tweet) {
      const settings = await settingsItem.getValue();
      const existingTweet = await this.getOne(tweet.tweetId);
      const embeddingModel = settings.openaiEmbeddingModel;

      const saveWithEmbeddings = async () => {
        // We have the content but no embeddings, so we need to generate them
        const embeddings = new OpenAIEmbeddings({
          openAIApiKey: settings.openaiApiKey,
          modelName: embeddingModel,
        });
        invariant(tweet.content, "Tweet content is required");
        const documentRes = await embeddings.embedDocuments([tweet.content]);
        const numTokens = getEncoding("cl100k_base").encode(
          tweet.content,
        ).length;
        await numTokensItem.setValue(
          Number((await numTokensItem.getValue()) || 0) + numTokens,
        );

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
      });
      const documentRes = await embeddings.embedDocuments(
        allTweetsWithContent.map((tweet) => tweet.content),
      );
      await numTokensItem.setValue(
        Number((await numTokensItem.getValue()) || 0) +
          documentRes.map((res) => res.length).reduce((a, b) => a + b),
      );

      const tweetsToUpsert = allTweetsWithContent.map((tweet, i) => ({
        ...tweet,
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
      return (await (await db).getAll("tweets")) as Tweet[];
    },
    async getMany(ids: Tweet["tweetId"][]) {
      return Promise.all(
        ids.map(async (id) => (await (await db).get("tweets", id)) as Tweet),
      );
    },
    async getTweetsWithoutEmbeddings() {
      const allTweets = await this.getAll();
      const allTweetsWithContent = allTweets.filter(
        (tweet): tweet is SetRequired<Tweet, "content" | "contentRaw"> =>
          Boolean(tweet.content),
      );
      return {
        "text-embedding-3-large": allTweetsWithContent.filter(
          (tweet) => !tweet["text-embedding-3-large"],
        ).length,
        "text-embedding-3-small": allTweetsWithContent.filter(
          (tweet) => !tweet["text-embedding-3-small"],
        ).length,
      };
    },
    async getMeta() {
      const allTweets = await this.getAll();

      const tweetsWithContent = allTweets.filter((tweet) => tweet.content);
      return {
        count: allTweets.length,
        tweetsWithContent: tweetsWithContent.length,
        countWithLargeEmbeddings: tweetsWithContent.filter(
          (tweet) => tweet["text-embedding-3-large"],
        ).length,
        countWithSmallEmbeddings: tweetsWithContent.filter(
          (tweet) => tweet["text-embedding-3-small"],
        ).length,
      };
    },
    async search({ q, nameFilter, contentFilter, settings }: SearchOptions) {
      const model = settings.openaiEmbeddingModel;
      invariant(model, "Model must be defined");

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

      const embeddings = new OpenAIEmbeddings({
        openAIApiKey: settings.openaiApiKey,
        modelName: settings.openaiEmbeddingModel,
      });

      const vectorStore = new MemoryVectorStore(embeddings);
      await vectorStore.addVectors(
        allTweets.map((tweet) => tweet[model]),
        allTweets.map(
          (tweet) =>
            new Document({
              pageContent: tweet.content,
              metadata: {
                tweetId: tweet.tweetId,
                hasMedia: tweet.mediaElements.length > 0,
                handle: tweet.handle,
                displayName: tweet.displayName,
              },
            }),
        ),
      );

      let embeddedSearchTerm: number[];
      try {
        embeddedSearchTerm = await embeddings.embedQuery(q);
      } catch (e) {
        console.error("Failed to embed query", e);
        throw e;
      }

      // Retrieve relevant tweets based on the user-provided search query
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
                  .parse(document.metadata.username)
                  .toLowerCase()
                  .includes(nameFilter.toLowerCase());
              conditions.push(cond);
            }
            return conditions.every((condition) => condition);
          },
        );

      const relevantTweets = (await this.getMany(
        relevantDocuments.map(([document]) =>
          z.string().parse(document.metadata.tweetId),
        ),
      )) as SetRequired<Tweet, "content" | "contentRaw">[];

      // Reorder the tweets based on the order of the relevantTweetsMeta
      return relevantDocuments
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
    },
  };
}

export const [registerTweetsRepo, getTweetsRepo] = defineProxyService(
  "tweets-repo",
  createTweetsRepo,
);
