import { defineBackground } from "wxt/sandbox";

import {
  getDriveStorage,
  registerDriveStorage,
} from "../../utils/drive-storage";
import { openExtensionDatabase } from "../../utils/idb";
import { settingsItem } from "../../utils/storage";
import { registerTweetsRepo } from "../../utils/tweets-repo";

export default defineBackground(() => {
  const idb = openExtensionDatabase();
  registerTweetsRepo(idb);
  registerDriveStorage();

  void settingsItem.getValue().then((value) => {
    if (value.cloudSyncEnabled) {
      const driveStorage = getDriveStorage();
      void driveStorage.sync();
    }
  });
});
