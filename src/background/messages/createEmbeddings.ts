import { OpenAIEmbeddings } from "@langchain/openai";
import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";
import { storage } from "~storage";
import { getSettings } from "~utils";
import tiktoken from "js-tiktoken";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const embeddingModel = req.body.embeddingModel;
  const key =
    embeddingModel === "text-embedding-3-small"
      ? "contentEmbedding"
      : "contentEmbeddingLarge";

  const allTweets = await db.tweets.toArray();
  console.log(allTweets.length);
  const tweetsWithoutEmbeddings = allTweets.filter((tweet) => !tweet[key]);

  const settings = await getSettings();
  const embeddings = new OpenAIEmbeddings({
    openAIApiKey: settings.openaiApiKey,
    modelName: embeddingModel,
  });
  const tweetsWithContent = tweetsWithoutEmbeddings.filter(
    (tweet) => tweet.content,
  );
  const documentRes = await embeddings.embedDocuments(
    tweetsWithContent.map((tweet) => tweet.content),
  );
  const numTokens = tiktoken
    .getEncoding("cl100k_base")
    .encode(tweetsWithContent.map((tweet) => tweet.content).join(" ")).length;
  await storage.set(
    "numTokens",
    Number((await storage.get("numTokens")) || 0) + numTokens,
  );

  const bulkUpdateResult = await db.tweets.bulkUpdate(
    tweetsWithContent.map((tweet, i) => ({
      key: tweet.tweetId,
      changes: {
        [key]: documentRes[i],
      },
    })),
  );

  console.log("Updated embeddings for", bulkUpdateResult, "tweets");

  return res.send({
    count: bulkUpdateResult,
  });
};

export default handler;
