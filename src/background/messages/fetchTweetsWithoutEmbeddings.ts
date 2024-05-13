import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const allTweets = await db.tweets.toArray();
  const allTweetsWithContent = allTweets.filter((tweet) => tweet.content);
  return res.send({
    "text-embedding-3-small": allTweetsWithContent.filter(
      (tweet) => !tweet.contentEmbedding,
    ).length,
    "text-embedding-3-large": allTweetsWithContent.filter(
      (tweet) => !tweet.contentEmbeddingLarge,
    ).length,
  });
};

export default handler;
