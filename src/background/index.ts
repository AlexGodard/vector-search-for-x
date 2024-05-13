import type { Table } from "dexie";
import Dexie from "dexie";

export {};

class TweetDatabase extends Dexie {
  public tweets!: Table<any, string>; // id is number in this case

  public constructor() {
    super("TweetDatabase");
    this.version(1).stores({
      tweets: "tweetId",
    });
  }
}

export const db = new TweetDatabase();
