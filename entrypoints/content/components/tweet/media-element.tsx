import React from "react";

import { cn } from "@acme/ui";

import type { Tweet } from "../../../../shared/tweets";
import { AnchorNoPropagation } from "./anchor-no-propagation";
import { PlayButton } from "./play-button";

export const MediaElement = ({
  mediaElement,
  tweet,
  isCompact = false,
  className,
}: {
  mediaElement: Tweet["mediaElements"][0];
  tweet: Tweet;
  isCompact?: boolean;
  className?: string;
}) => {
  const img = (
    <img
      src={mediaElement.src}
      className={cn("h-full", {
        "max-h-[510px] object-contain": !isCompact,
        "w-full object-cover": isCompact || mediaElement.type === "video",
        "w-full bg-black object-contain": mediaElement.type === "video",
      })}
      alt=""
    />
  );

  const content = (
    <>
      {mediaElement.type === "video" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-secondary/50">
            <PlayButton />
          </div>
        </div>
      )}
      {img}
      {mediaElement.caption && (
        <div className="absolute bottom-[12px] left-[12px] right-[12px]">
          <span className="inline-block h-[20px] whitespace-nowrap break-words rounded bg-black/70 px-1.5 text-[13px] text-white">
            {mediaElement.caption}
          </span>
        </div>
      )}
    </>
  );

  return (
    <div className={cn("relative h-full w-full", className)}>
      {mediaElement.type === "photo" ? (
        <AnchorNoPropagation href={"https://x.com" + mediaElement.url}>
          {content}
        </AnchorNoPropagation>
      ) : (
        <AnchorNoPropagation
          href={"https://x.com/" + tweet.handle + "/status/" + tweet.tweetId}
          className="relative block h-full"
        >
          {content}
        </AnchorNoPropagation>
      )}
    </div>
  );
};
