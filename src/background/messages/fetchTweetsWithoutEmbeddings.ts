import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const key =
    req.body.otherModel === "text-embedding-3-small"
      ? "contentEmbedding"
      : "contentEmbeddingLarge";

  const allTweets = await db.tweets.toArray();
  console.log(allTweets.length);
  const tweetsWithoutEmbeddings = allTweets.filter((tweet) => !tweet[key]);

  console.log("Found tweets without embeddings:", tweetsWithoutEmbeddings);

  return res.send({
    count: tweetsWithoutEmbeddings.length,
  });
};

export default handler;
