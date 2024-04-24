import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  const allTweets = await db.tweets.toArray();

  return res.send({
    count: allTweets.length,
  });
};

export default handler;
