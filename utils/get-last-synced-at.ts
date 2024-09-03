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
  const baseUrl = "https://www.googleapis.com/drive/v3";

  try {
    const token = z.string().parse(await getAuthToken());

    // List files in the appDataFolder
    const listResponse = await fetch(
      `${baseUrl}/files?spaces=appDataFolder&fields=files(id)&pageSize=1000`,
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

    console.log(`Found ${listResult.files.length} files in appDataFolder`);

    // Delete each file
    const deletePromises = listResult.files.map(async (file) => {
      const deleteResponse = await fetch(`${baseUrl}/files/${file.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!deleteResponse.ok) {
        throw new Error(
          `Failed to delete file ${file.id}: HTTP error! status: ${deleteResponse.status}`,
        );
      }
    });

    // Wait for all delete operations to complete
    await Promise.all(deletePromises);

    console.log("All files deleted successfully");

    return { success: true, deletedCount: listResult.files.length };
  } catch (error) {
    console.error("Failed to delete tweets from cloud:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

interface BatchRequest {
  method: string;
  path: string;
  headers: {
    "Content-Type": string;
    "Content-ID": string;
    [key: string]: string;
  };
  body?: string;
}

function createBatchRequestBody(requests: BatchRequest[]): string {
  let body = "";
  requests.forEach((req) => {
    body += "--batch_boundary\r\n";
    body += "Content-Type: application/http\r\n";
    body += `Content-ID: ${req.headers["Content-ID"]}\r\n\r\n`;
    body += `${req.method} ${req.path}\r\n`;
    Object.entries(req.headers).forEach(([key, value]) => {
      body += `${key}: ${value}\r\n`;
    });
    body += "\r\n";
    if (req.body) body += req.body + "\r\n";
  });
  body += "--batch_boundary--";
  return body;
}
