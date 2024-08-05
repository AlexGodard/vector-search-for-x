import React from "react";

import { cn } from "@acme/ui";

import type { Tweet } from "../../../../shared/tweets";
import { MediaElement } from "./media-element";

export const MediaElements = ({ tweet }: { tweet: Tweet }) => {
  const mediaElements = tweet.mediaElements;
  if (mediaElements.length === 0) return null;

  const className = cn(
    "grid gap-0.5 overflow-hidden rounded-2xl mt-[12px] border",
    {
      "grid-cols-1": mediaElements.length === 1,
      "grid-cols-2": mediaElements.length >= 2,
      "grid-rows-2": mediaElements.length >= 3,
      "grid-auto-flow-row": mediaElements.length === 4,
      "w-fit": mediaElements.length === 1 && mediaElements[0]?.type === "photo",
    },
    mediaElements.length === 1 ? "max-h-[510px]" : "max-h-[320px]",
  );

  return (
    <div className={className}>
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
              isCompact={mediaElements.length > 1}
              className="[&_img]:w-full [&_img]:object-cover"
            />
          ))
      )}
    </div>
  );
};
