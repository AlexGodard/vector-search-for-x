import { Document } from "@langchain/core/documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda } from "@langchain/core/runnables";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import type { PlasmoMessaging } from "@plasmohq/messaging";
import { sentry } from "~lib/sentry";
import { storage } from "~storage";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import qs from "qs";
import { z } from "zod";

import { db } from "..";

export const retrieveResults = async (
  searchQuery: string,
  tabId: number,
  filters: {
    contentFilter?: "has-media" | "text-only";
    nameFilter?: string;
    settings: {
      displayScores: boolean;
      openaiApiKey: string;
      openaiEmbeddingModel: string;
      maxNumberOfResults: number;
      hideResultsUnder: number;
    };
  },
) => {
  const key =
    filters.settings.openaiEmbeddingModel === "text-embedding-3-small"
      ? "contentEmbedding"
      : "contentEmbeddingLarge";

  const allTweets = (await db.tweets.toArray()).filter((tweet) =>
    Boolean(tweet[key]),
  );

  const embeddings = new OpenAIEmbeddings({
    openAIApiKey: filters.settings.openaiApiKey,
    modelName: filters.settings.openaiEmbeddingModel,
  });

  const vectorStore = new MemoryVectorStore(embeddings);
  await vectorStore.addVectors(
    allTweets.map((tweet) => tweet[key]),
    allTweets.map(
      (tweet) =>
        new Document({
          pageContent: tweet.content,
          metadata: {
            tweetId: tweet.tweetId,
            hasMedia: tweet.mediaElements.length > 0,
            username: tweet.username,
            displayName: tweet.displayName,
          },
        }),
    ),
  );

  // const system = `You are an expert at converting user questions into Twitter search queries.
  // You have access to Twitter's database of tweets.
  // Given a question, return a structured query optimized to retrieve the most relevant tweets.
  // If there are acronyms or words you are not familiar with, do not try to rephrase them.`;
  //
  // const prompt = ChatPromptTemplate.fromMessages([
  //   ["system", system],
  //   ["human", "{query}"],
  // ]);

  // const llm = new ChatOpenAI({
  //   modelName: "gpt-3.5-turbo-0125",
  //   temperature: 0,
  //   openAIApiKey: "OPENAI_API_KEY_REMOVED",
  // });
  //
  // const searchSchema = z
  //   .object({
  //     query: z.string().describe("Twitter search query"),
  //   })
  //   .describe("Schema for Twitter search queries");

  // const prettyPrint = (obj: z.infer<typeof searchSchema>) => {
  //   for (const field in obj) {
  //     if (obj[field] !== undefined) {
  //       console.log(`${field}: ${JSON.stringify(obj[field], null, 2)}`);
  //     }
  //   }
  // };
  //
  // const prettyPrintRunnable = new RunnableLambda({
  //   func: prettyPrint,
  // }).withConfig({ runName: "prettyPrint" });
  //
  // const llmWithTools = llm.withStructuredOutput(searchSchema, {
  //   name: "TweetSearch",
  // });

  // const queryAnalyzer = prompt.pipe(llmWithTools);
  //
  // await queryAnalyzer.pipe(prettyPrintRunnable).invoke({ query: searchQuery });

  let embeddedSearchTerm: number[];
  try {
    embeddedSearchTerm = await embeddings.embedQuery(searchQuery);
  } catch (e) {
    console.error("Failed to embed query", e);
    throw e;
  }

  // Retrieve relevant tweets based on the user-provided search query
  const relevantTweetsMeta = await vectorStore.similaritySearchVectorWithScore(
    embeddedSearchTerm,
    filters.settings.maxNumberOfResults,
    (document) => {
      let conditions = [];
      if (filters.contentFilter === "has-media") {
        conditions.push(document.metadata.hasMedia);
      }
      if (filters.contentFilter === "text-only") {
        conditions.push(!document.metadata.hasMedia);
      }
      if (filters.nameFilter) {
        const cond =
          document.metadata.displayName
            .toLowerCase()
            .includes(filters.nameFilter.toLowerCase() as string) ||
          document.metadata.username
            .toLowerCase()
            .includes(filters.nameFilter.toLowerCase() as string);
        console.log(cond, document);
        conditions.push(cond);
      }
      return conditions.every((condition) => condition);
    },
  );

  const relevantTweets = await db.tweets
    .where("tweetId")
    .anyOf(relevantTweetsMeta.map(([tweet]) => tweet.metadata.tweetId))
    .toArray();

  // Reorder the tweets based on the order of the relevantTweetsMeta
  const orderedTweets = relevantTweetsMeta
    .map(([tweet, score]) => {
      const foundTweet = relevantTweets.find(
        (t) => t.tweetId === tweet.metadata.tweetId,
      );
      return {
        ...foundTweet,
        score,
      };
    })
    .filter((tweet) => tweet.score >= filters.settings.hideResultsUnder);

  return orderedTweets;
};

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  try {
    const results = await retrieveResults(
      req.body.q,
      req.sender.tab.id,
      req.body,
    );
    return res.send({ data: results });
  } catch (e) {
    sentry.captureException(e);
    console.error("Failed to retrieve results", e);
    return res.send({ error: e.message });
  }
};

export default handler;
