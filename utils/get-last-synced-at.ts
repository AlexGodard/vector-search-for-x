import { BlobReader, BlobWriter, ZipWriter } from "@zip.js/zip.js";
import { z } from "zod";

import { lastSyncedAtItem } from "./storage";

export function getAuthToken() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, function (token) {
      if (chrome.runtime.lastError) {
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        reject(chrome.runtime.lastError);
      } else {
        resolve(token);
      }
    });
  });
}

export async function deleteAllTweetsFromCloud() {
  try {
    const token = z.string().parse(await getAuthToken());

    // 1. Fetch existing file from Google Drive
    const listResponse = await fetch(
      "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='tweets.zip'&fields=files(id)",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
    const listResult = z
      .object({
        files: z.array(z.object({ id: z.string() })),
      })
      .parse(await listResponse.json());
    const existingFileId = listResult.files[0]?.id;

    if (!existingFileId) {
      // console.log("No existing tweets file found. Nothing to delete.");
      return { success: true };
    }

    // 2. Create an empty zip file
    const zipWriter = new ZipWriter(new BlobWriter("application/zip"));
    await zipWriter.add(
      "tweets.json",
      new BlobReader(new Blob([JSON.stringify([])])),
    );
    const emptyZipContent = await zipWriter.close();

    // 3. Update the existing file with empty content
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`;
    const metadata = {
      name: "tweets.zip",
      mimeType: "application/zip",
    };

    const formData = new FormData();
    formData.append(
      "metadata",
      new Blob([JSON.stringify(metadata)], { type: "application/json" }),
    );
    formData.append("file", emptyZipContent);

    const updateResponse = await fetch(updateUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!updateResponse.ok) {
      throw new Error("Failed to update Drive file with empty content");
    }

    // 4. Update last synced time
    await lastSyncedAtItem.setValue(new Date().getTime());

    // console.log("All tweets deleted from cloud storage successfully");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete tweets from cloud:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
