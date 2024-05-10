import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const key =
    req.body.otherModel === "text-embedding-3-small"
      ? "contentEmbedding"
      : "contentEmbeddingLarge";

  const allTweets = await db.tweets.toArray();
  const tweetsWithoutEmbeddings = allTweets.filter((tweet) => !tweet[key]);

  return res.send({
    count: tweetsWithoutEmbeddings.length,
  });
};

export default handler;
