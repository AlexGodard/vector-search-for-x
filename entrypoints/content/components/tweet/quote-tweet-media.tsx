import React from "react";
import invariant from "tiny-invariant";

import { cn } from "@acme/ui";

import { useStorage } from "../../../../hooks/useStorage";
import type { Tweet } from "../../../../shared/tweets";
import { settingsItem } from "../../../../utils/storage";
import { MediaElement } from "./media-element";

export const QuoteTweetMedia = ({ tweet }: { tweet: Tweet }) => {
  const [settings] = useStorage("settings", settingsItem);
  invariant(tweet.quoteTweet, "Quote tweet is required");
  const isCompact =
    tweet.mediaElements.length > 0 ||
    !settings.data?.showOriginalThumbnailSizes;
  const mediaElements = tweet.quoteTweet.mediaElements;
  if (mediaElements.length === 0) return null;

  const gridClassName = cn("grid gap-0.5 overflow-hidden rounded-md", {
    "grid-cols-1 [&_img]:mx-auto": mediaElements.length === 1,
    "grid-cols-2": mediaElements.length >= 2,
    "grid-rows-2": mediaElements.length >= 3,
    "grid-auto-flow-row": mediaElements.length === 4,
  });

  console.log(isCompact);
  const containerClassName = isCompact
    ? "mr-[12px] size-[100px] flex-shrink-0 rounded-2xl overflow-hidden border"
    : cn(
        "pt-2",
        mediaElements.length === 1 ? "max-h-[510px]" : "max-h-[300px] w-full",
      );

  return (
    <div className={cn(gridClassName, containerClassName)}>
      {mediaElements.length === 3 ? (
        <>
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[0]!}
            tweet={tweet}
            isCompact={isCompact}
            className="row-span-2 [&_img]:w-full [&_img]:object-cover"
          />
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[1]!}
            tweet={tweet}
            isCompact={isCompact}
            className="[&_img]:w-full [&_img]:object-cover"
          />
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[2]!}
            tweet={tweet}
            isCompact={isCompact}
            className={cn(
              /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
              mediaElements[2]!.type === "photo" &&
                "[&_img]:w-full [&_img]:object-cover",
            )}
          />
        </>
      ) : (
        mediaElements
          .slice(0, 4)
          .map((mediaElement, index) => (
            <MediaElement
              key={index}
              mediaElement={mediaElement}
              tweet={tweet}
              isCompact={isCompact}
              className={cn(
                mediaElements.length > 1 &&
                  mediaElement.type === "photo" &&
                  "[&_img]:w-full [&_img]:object-cover",
                mediaElement.type === "video" &&
                  settings.data?.showOriginalThumbnailSizes &&
                  "[&_img]:max-h-[290px] [&_img]:object-contain",
              )}
            />
          ))
      )}
    </div>
  );
};
