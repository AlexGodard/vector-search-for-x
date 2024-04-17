import { OpenAIEmbeddings } from "@langchain/openai";
import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";
import { tweetSchema, type Tweet } from "~shared/tweets";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const tweet = tweetSchema.parse(req.body);
  const [existingTweet] = await db.tweets
    .where({ tweetId: tweet.tweetId })
    .toArray();
  if (
    existingTweet?.contentEmbedding &&
    existingTweet?.content === tweet.content
  ) {
    // No need to generate embeddings if the content hasn't changed
    await db.tweets.put({ ...existingTweet, ...tweet });
    return;
  }
  if (tweet.content) {
    const embeddings = new OpenAIEmbeddings({
      openAIApiKey: "OPENAI_API_KEY_REMOVED",
      modelName: "text-embedding-3-small",
    });
    const documentRes = await embeddings.embedDocuments([tweet.content]);
    await db.tweets.put({ ...tweet, contentEmbedding: documentRes[0] });
    return;
  }
};

export default handler;
