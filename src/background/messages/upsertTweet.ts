import { OpenAIEmbeddings } from "@langchain/openai";
import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";
import { tweetSchema } from "~shared/tweets";
import { storage } from "~storage";
import { getSettings } from "~utils";
import tiktoken from "js-tiktoken";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const settings = await getSettings();
  const tweet = tweetSchema.parse(req.body);
  const [existingTweet] = await db.tweets
    .where({ tweetId: tweet.tweetId })
    .toArray();
  const embeddingModel = settings.openaiEmbeddingModel;
  const key =
    embeddingModel === "text-embedding-3-small"
      ? "contentEmbedding"
      : "contentEmbeddingLarge";

  if (existingTweet?.[key] && existingTweet?.content === tweet.content) {
    // No need to generate embeddings if the content hasn't changed
    await db.tweets.put({ ...existingTweet, ...tweet });
    return res.send({});
  }
  if (tweet.content) {
    try {
      const embeddings = new OpenAIEmbeddings({
        openAIApiKey: settings.openaiApiKey,
        modelName: embeddingModel,
      });
      const documentRes = await embeddings.embedDocuments([tweet.content]);
      const numTokens = tiktoken
        .getEncoding("cl100k_base")
        .encode(tweet.content).length;
      await storage.set(
        "numTokens",
        Number((await storage.get("numTokens")) || 0) + numTokens,
      );

      await db.tweets.put({ ...tweet, [key]: documentRes[0] });
      return res.send({});
    } catch (error) {
      await db.tweets.put(tweet);
      return res.send({});
    }
  }
};

export default handler;
