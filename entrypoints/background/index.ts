import { browser } from "wxt/browser";
import { defineBackground } from "wxt/sandbox";

import { openExtensionDatabase } from "../../utils/idb";
import { registerTweetsRepo } from "../../utils/tweets-repo";

export default defineBackground(() => {
  const idb = openExtensionDatabase();
  const tweetsRepo = registerTweetsRepo(idb);

  void tweetsRepo.getAll().then(console.log);
});
