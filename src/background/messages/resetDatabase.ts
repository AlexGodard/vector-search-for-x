import type { PlasmoMessaging } from "@plasmohq/messaging";
import { db } from "~background";

const handler: PlasmoMessaging.MessageHandler = async (req, res) => {
  await db.tweets.clear();

  return res.send({
    message: "Database cleared",
  });
};

export default handler;
