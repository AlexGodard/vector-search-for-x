import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const allTweets = await db.tweets.toArray();

  const tweetsWithContent = allTweets.filter((tweet) => tweet.content);
  return res.send({
    count: allTweets.length,
    tweetsWithContent: tweetsWithContent.length,
    countWithLargeEmbeddings: tweetsWithContent.filter(
      (tweet) => tweet.contentEmbeddingLarge,
    ).length,
    countWithSmallEmbeddings: tweetsWithContent.filter(
      (tweet) => tweet.contentEmbedding,
    ).length,
  });
};

export default handler;
