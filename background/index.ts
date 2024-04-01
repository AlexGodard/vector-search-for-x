import { Document } from "@langchain/core/documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda } from "@langchain/core/runnables";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { Storage } from "@plasmohq/storage";
import type { Tweet } from "~content";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import qs from "qs";
import { z } from "zod";

export {};

console.log(
  "Live now; make now always the most precious time. Now will never come again.",
);

const storage = new Storage({ area: "local", copiedKeyList: ["tweetsMap"] });

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete") {
    console.log("URL SEARCH: ", tab.url);
    const query = qs.parse(new URL(tab.url).search, {
      ignoreQueryPrefix: true,
      strictNullHandling: true,
    });
    const searchQuery = query?.q;
    const selectedTab = query?.f;

    if (searchQuery) {
      chrome.tabs.sendMessage(
        tabId,
        { type: "navigated-to-search" },
        function (response) {
          console.log(response);
        },
      );

      if (selectedTab === "seen") {
        await retrieveResults(searchQuery as string, tabId);
      }
    }
  }
});

const retrieveResults = async (searchQuery: string, tabId: number) => {
  const embeddings = new OpenAIEmbeddings({
    openAIApiKey: "OPENAI_API_KEY_REMOVED",
  });
  const tweetsMap: Record<string, Tweet> = await storage.get("tweetsMap");
  const tweetsToEmbed = Object.values(tweetsMap)
    .filter((tweet) => tweet.content)
    .filter((tweet) => !tweet.contentEmbedding);

  console.log("Embedding tweets", tweetsToEmbed.length, "tweets");
  const documentRes = await embeddings.embedDocuments(
    tweetsToEmbed.map((tweet) => tweet.content),
  );
  console.log("Embedded tweets", documentRes.length, "tweets");
  console.log(documentRes);

  const tweetsWithEmbeddings = tweetsToEmbed.map((tweet, index) => {
    tweet.contentEmbedding = documentRes[index];
    return tweet;
  });

  const updatedMap = {
    ...tweetsMap,
    ...tweetsWithEmbeddings.reduce(
      (acc, tweet) => {
        acc[tweet.tweetId] = tweet;
        return acc;
      },
      {} as Record<string, Tweet>,
    ),
  };

  // Save that to storage
  await storage.set("tweetsMap", updatedMap);

  const allTweets: Tweet[] = Object.values(updatedMap).filter((tweet: Tweet) =>
    Boolean(tweet.content),
  );

  const vectorStore = new MemoryVectorStore(
    new OpenAIEmbeddings({
      openAIApiKey: "OPENAI_API_KEY_REMOVED",
    }),
  );
  await vectorStore.addVectors(
    allTweets.map((tweet) => tweet.contentEmbedding),
    allTweets.map(
      (tweet) =>
        new Document({
          pageContent: tweet.content,
          metadata: { tweetId: tweet.tweetId },
        }),
    ),
  );
  const retriever = vectorStore.asRetriever({
    k: 5,
    searchType: "similarity",
  });

  const system = `You are an expert at converting user questions into Twitter search queries.
You have access to Twitter's database of tweets.
Given a question, return a structured query optimized to retrieve the most relevant tweets.
If there are acronyms or words you are not familiar with, do not try to rephrase them.`;

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", system],
    ["human", "{query}"],
  ]);

  const llm = new ChatOpenAI({
    modelName: "gpt-3.5-turbo-0125",
    temperature: 0,
    openAIApiKey: "OPENAI_API_KEY_REMOVED",
  });

  const searchSchema = z
    .object({
      query: z.string().describe("Twitter search query"),
    })
    .describe("Schema for Twitter search queries");

  const prettyPrint = (obj: z.infer<typeof searchSchema>) => {
    for (const field in obj) {
      if (obj[field] !== undefined) {
        console.log(`${field}: ${JSON.stringify(obj[field], null, 2)}`);
      }
    }
  };

  const prettyPrintRunnable = new RunnableLambda({
    func: prettyPrint,
  }).withConfig({ runName: "prettyPrint" });

  const llmWithTools = llm.withStructuredOutput(searchSchema, {
    name: "TweetSearch",
  });

  const queryAnalyzer = prompt.pipe(llmWithTools);

  await queryAnalyzer.pipe(prettyPrintRunnable).invoke({ query: searchQuery });

  // Retrieve relevant tweets based on the user-provided search query
  const relevantTweets = await retriever.getRelevantDocuments(searchQuery);

  chrome.tabs.sendMessage(
    tabId,
    { type: "fetched-relevant-tweets", relevantTweets },
    function (response) {
      console.log(response);
    },
  );

  console.log("Retrieved relevant tweets", relevantTweets, "tweets");
};
