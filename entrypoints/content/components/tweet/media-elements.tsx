import React from "react";

import { cn } from "@/lib/utils";

import { useStorage } from "../../../../hooks/useStorage";
import type { Tweet } from "../../../../shared/tweets";
import { settingsItem } from "../../../../utils/storage";
import { MediaElement } from "./media-element";

export const MediaElements = ({ tweet }: { tweet: Tweet }) => {
  const [settings] = useStorage("settings", settingsItem);
  const mediaElements = tweet.mediaElements;
  if (mediaElements.length === 0 || !settings.data) return null;

  const className = cn("grid gap-0.5 overflow-hidden rounded-2xl border", {
    "grid-cols-1": mediaElements.length === 1,
    "grid-cols-2": mediaElements.length >= 2,
    "grid-rows-2": mediaElements.length >= 3,
    "grid-auto-flow-row": mediaElements.length === 4,
    "w-fit": mediaElements.length === 1 && mediaElements[0]?.type === "photo",
    "max-h-[510px]":
      mediaElements.length === 1 && settings.data.showOriginalThumbnailSizes,
    "max-h-[320px]":
      mediaElements.length !== 1 && settings.data.showOriginalThumbnailSizes,
    "max-h-[120px]": !settings.data.showOriginalThumbnailSizes,
  });

  const isCompact = !settings.data.showOriginalThumbnailSizes;
  const containerClassName = isCompact
    ? "mr-[12px] size-[100px] flex-shrink-0 rounded-2xl overflow-hidden border"
    : "";

  return (
    <div className={cn(className, containerClassName)}>
      {mediaElements.length === 3 ? (
        <>
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[0]!}
            tweet={tweet}
            className="row-span-2 [&_img]:w-full [&_img]:object-cover"
          />
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[1]!}
            tweet={tweet}
            className="[&_img]:w-full [&_img]:object-cover"
          />
          <MediaElement
            /* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
            mediaElement={mediaElements[2]!}
            tweet={tweet}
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
              isCompact={
                mediaElements.length > 1 ||
                !settings.data.showOriginalThumbnailSizes
              }
              className={cn(
                settings.data.showOriginalThumbnailSizes
                  ? "[&_img]:w-full [&_img]:object-cover"
                  : undefined,
              )}
            />
          ))
      )}
    </div>
  );
};
