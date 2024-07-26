import { defineBackground } from "wxt/sandbox";

import { registerDriveStorage } from "../../utils/drive-storage";
import { openExtensionDatabase } from "../../utils/idb";
import { registerTweetsRepo } from "../../utils/tweets-repo";

export default defineBackground(() => {
  const idb = openExtensionDatabase();
  registerTweetsRepo(idb);
  registerDriveStorage();
});
