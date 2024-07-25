import { browser } from "wxt/browser";
import { defineBackground } from "wxt/sandbox";

import type { Tweet } from "../../shared/tweets";
import { openExtensionDatabase } from "../../utils/idb";
import { getTweetsRepo, registerTweetsRepo } from "../../utils/tweets-repo";

export default defineBackground(() => {
  const idb = openExtensionDatabase();
  registerTweetsRepo(idb);

  function getAuthToken() {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, function (token) {
        console.log(token, chrome.runtime.lastError);
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(token);
        }
      });
    });
  }

  async function syncToDrive(data: Tweet[]) {
    console.log("Inside syncToDrive", data);
    try {
      const token = await getAuthToken();
      const response = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart?key=GOOGLE_API_KEY_REMOVED",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/related; boundary=foo_bar_baz",
          },
          body:
            "--foo_bar_baz\r\n" +
            "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
            JSON.stringify({
              name: "syncData.json",
              parents: ["appDataFolder"],
            }) +
            "\r\n" +
            "--foo_bar_baz\r\n" +
            "Content-Type: application/json\r\n\r\n" +
            JSON.stringify(data) +
            "\r\n" +
            "--foo_bar_baz--",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to upload to Drive");
      }

      console.log("Data synced to Drive successfully");
    } catch (error) {
      console.error("Sync failed:", error);
    }
  }

  // Listen for messages from content scripts or popup
  browser.runtime.onMessage.addListener(
    async (message, sender, sendResponse) => {
      console.log("Received message:", message);
      if (message.action === "syncData") {
        const tweetsRepo = getTweetsRepo();
        const allTweets = await tweetsRepo.getAll();
        syncToDrive(allTweets)
          .then(() => sendResponse({ success: true }))
          .catch((error) =>
            sendResponse({ success: false, error: error.message }),
          );
        return true; // Indicates we will send a response asynchronously
      }
    },
  );
});
