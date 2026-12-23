import type { ReactElement } from "react";
import React from "react";
import type { DOMNode, HTMLReactParserOptions } from "html-react-parser";
import parse, { attributesToProps, domToReact } from "html-react-parser";
import type { SetRequired } from "type-fest";
import { z } from "zod";

import { cn } from "@/lib/utils";

import { useStorage } from "../../../../hooks/useStorage";
import type { Tweet as TweetType } from "../../../../shared/tweets";
import { formatCompactTimeAgo } from "../../../../utils";
import { settingsItem } from "../../../../utils/storage";
import { AnchorNoPropagation } from "./anchor-no-propagation";
import { Interactions } from "./interactions";
import { MediaElements } from "./media-elements";
import { PlayButton } from "./play-button";
import { QuoteTweetMedia } from "./quote-tweet-media";

// @ts-expect-error Yeah
const isElement = (domNode: DOMNode): domNode is Element => {
  const isTag = ["tag", "script"].includes(domNode.type);
  // @ts-expect-error Yeah
  const hasAttributes = (domNode as unknown as Element).attribs !== undefined;

  return isTag && hasAttributes;
};

export const Tweet = ({
  tweet,
}: {
  tweet: SetRequired<TweetType & { score: number }, "content" | "contentRaw">;
}) => {
  const [settings] = useStorage("settings", settingsItem);
  const renderDisplayName = (
    rawContent: string,
    tweetData: TweetType | NonNullable<TweetType["quoteTweet"]>,
  ) => {
    const options: HTMLReactParserOptions = {
      replace: (domNode) => {
        if (isElement(domNode)) {
          if (domNode.tagName === "a") {
            // Remove the anchor tag, but keep its contents
            // @ts-expect-error Yeah
            return domToReact(domNode.children, options);
          }
          if (domNode.tagName === "svg" || domNode.tagName === "img") {
            const element = domToReact([domNode]) as React.ReactElement<{
              className?: string;
            }>;
            return React.cloneElement(element, {
              className: cn(
                "h-[18.75px] relative ml-0.5 inline-block align-text-bottom user-select-none max-w-[20px] max-h-[20px]",
                {
                  "fill-[#1DA1F2]":
                    tweetData.verified &&
                    !tweetData.goldVerified &&
                    !tweetData.silverVerified,
                  "fill-[#829aab]": tweetData.silverVerified,
                  "fill-[#FFD600]": tweetData.goldVerified,
                  "dark:fill-[rgba(231,233,234,1.00)]": tweetData.isProtected,
                },
                domNode.tagName === "svg" ? "h-[18.75px]" : "h-[18.75px]",
              ),
            });
          }
          // Ensure all elements stay inline
          if (domNode.tagName === "div") {
            // @ts-expect-error Yeah
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            const props = attributesToProps(domNode.attribs);
            return (
              // @ts-expect-error Yeah
              <span {...props}>{domToReact(domNode.children, options)}</span>
            );
          }
        }
        return domNode;
      },
    };
    return (
      <span className="inline-flex items-center">
        {parse(rawContent, options)}
      </span>
    );
  };
  const contentOptions: HTMLReactParserOptions = {
    replace: (domNode) => {
      if (isElement(domNode)) {
        // @ts-expect-error Yeah
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        const props = attributesToProps(domNode.attribs);
        // @ts-expect-error Yeah
        if (domNode.name === "a") {
          let href = z.string().parse(props.href);
          if (href.startsWith("/hashtag/")) {
            href = `https://x.com${href}`;
          } else if (href.startsWith("/")) {
            // This is likely a @handle
            href = `https://x.com${href}`;
          }
          return (
            <a
              {...props}
              href={href}
              className="text-[rgb(29,155,240)] hover:underline"
              target="_blank"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              {/*@ts-expect-error Yeah*/}
              {domToReact(domNode.children, contentOptions)}
            </a>
          );
        }
        // @ts-expect-error Yeah
        if (domNode.name === "img") {
          return (
            <img
              {...props}
              className="mx-[0.075rem] inline-block size-[18px] align-[-20%]"
            />
          );
        }
        // For other elements, keep their original structure
        // @ts-expect-error Yeah
        return domToReact(domNode, contentOptions) as ReactElement;
      }
      return domNode;
    },
  };

  const mainTweetHasMedia = tweet.mediaElements.length > 0;

  return (
    <div
      className="font-chirp flex px-4 pt-4 transition hover:cursor-pointer hover:bg-primary/[0.03]"
      onClick={() =>
        window.open(
          "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId,
          "_blank",
        )
      }
    >
      <div className="mr-[8px] grow-0 basis-[40px]">
        <a href={"https://x.com/" + tweet.handle} target="_blank">
          <img
            src={tweet.avatarUrl}
            className={cn(
              "size-[40px] max-w-none transition-opacity hover:opacity-90",
              tweet.goldVerified ? "rounded-sm" : "rounded-full",
            )}
            alt={tweet.displayName}
          ></img>
        </a>
      </div>
      <div className="w-full min-w-[0] grow basis-0 pb-[12px] text-[15px] leading-[20px]">
        <div className="mb-0.5 flex w-full min-w-[0] flex-shrink flex-row align-baseline text-muted-foreground">
          <AnchorNoPropagation
            href={"https://x.com/" + tweet.handle}
            className="min-w-[0] shrink overflow-hidden whitespace-nowrap break-words font-bold text-primary hover:[&_span]:underline"
          >
            {renderDisplayName(tweet.displayNameRaw, tweet)}
          </AnchorNoPropagation>
          <div className="flex min-w-[0] shrink">
            <AnchorNoPropagation
              href={"https://x.com/" + tweet.handle}
              className="ml-1 min-w-[0] shrink overflow-hidden whitespace-nowrap break-words text-muted-foreground"
              style={{ fontFeatureSettings: '"ss01"' }}
            >
              @{tweet.handle}
            </AnchorNoPropagation>
            <span className="px-1">·</span>
            <AnchorNoPropagation
              href={
                "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId
              }
              className="whitespace-nowrap break-words hover:underline"
            >
              {formatCompactTimeAgo(new Date(tweet.timestamp))}
            </AnchorNoPropagation>
            {settings.data?.displayScores && (
              <>
                <span className="px-1">·</span>
                <span className="text-muted-foreground">
                  {tweet.score ? `${tweet.score.toFixed(2)}` : ""}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="inline whitespace-pre-wrap font-normal [&>a>span:last-child:nth-child(1)]:text-[0.001px] [&>a>span:nth-last-child(n+2)]:text-[0.001px] [&>div]:inline-flex [&>div]:leading-3">
          {parse(tweet.contentRaw, contentOptions)}
          {tweet.isLongTweet && (
            <AnchorNoPropagation
              className="block text-[rgb(29,155,240)] hover:underline"
              href={
                "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId
              }
            >
              Show more
            </AnchorNoPropagation>
          )}
        </div>
        <div className="mt-[12px] space-y-1">
          <MediaElements tweet={tweet} />
          {tweet.quoteTweet && (
            <div
              className="overflow-hidden rounded-2xl border transition hover:cursor-pointer hover:bg-primary/[0.02]"
              onClick={(e) => {
                e.stopPropagation();
                return window.open(
                  "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId,
                  "_blank",
                );
              }}
            >
              <div className="flex w-full items-center p-[12px] pb-0 text-muted-foreground">
                <img
                  src={tweet.quoteTweet.avatarUrl}
                  className="mr-1 size-7 rounded-full"
                />
                <div className="flex w-full min-w-[0] max-w-full shrink">
                  <AnchorNoPropagation
                    href={"https://x.com/" + tweet.quoteTweet.handle}
                    className="min-w-[0] shrink overflow-hidden overflow-x-clip whitespace-nowrap"
                  >
                    <span className="break-words font-bold text-primary group-hover:underline">
                      {renderDisplayName(
                        tweet.quoteTweet.displayNameRaw,
                        tweet.quoteTweet,
                      )}
                    </span>
                  </AnchorNoPropagation>
                  <div className="flex min-w-[0] max-w-full shrink">
                    <AnchorNoPropagation
                      href={"https://x.com/" + tweet.quoteTweet.handle}
                      className="min-w-[0] shrink overflow-hidden whitespace-nowrap break-words"
                    >
                      <span
                        className="ml-1"
                        style={{ fontFeatureSettings: '"ss01"' }}
                      >
                        @{tweet.quoteTweet.handle}
                      </span>
                    </AnchorNoPropagation>
                    <span className="px-1">·</span>
                    <AnchorNoPropagation
                      href={
                        "https://x.com/" +
                        tweet.handle +
                        "/status/" +
                        tweet.tweetId
                      }
                      className="flex-shrink-0 whitespace-nowrap break-words hover:underline"
                    >
                      {formatCompactTimeAgo(
                        new Date(tweet.quoteTweet.timestamp),
                      )}
                    </AnchorNoPropagation>
                  </div>
                </div>
              </div>
              {mainTweetHasMedia ||
              !settings.data?.showOriginalThumbnailSizes ? (
                <div className="mt-[8px] flex items-start px-[12px] pb-[12px]">
                  <QuoteTweetMedia tweet={tweet} />
                  <div className="line-clamp-5 whitespace-pre-wrap">
                    {tweet.quoteTweet.contentRaw &&
                      parse(tweet.quoteTweet.contentRaw, contentOptions)}
                    {tweet.quoteTweet.isLongTweet && (
                      <AnchorNoPropagation
                        className="block text-[rgb(29,155,240)] hover:underline"
                        href={`https://x.com/${tweet.handle}/status/${tweet.tweetId}`}
                      >
                        Show more
                      </AnchorNoPropagation>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="px-[12px] pb-[12px]">
                    {tweet.quoteTweet.contentRaw && (
                      <div className="mt-[4px] line-clamp-5 whitespace-pre-wrap">
                        {parse(tweet.quoteTweet.contentRaw, contentOptions)}
                      </div>
                    )}
                    {tweet.quoteTweet.isLongTweet && (
                      <AnchorNoPropagation
                        className="block text-[rgb(29,155,240)] hover:underline"
                        href={`https://x.com/${tweet.handle}/status/${tweet.tweetId}`}
                      >
                        Show more
                      </AnchorNoPropagation>
                    )}
                  </div>
                  <QuoteTweetMedia tweet={tweet} />
                </>
              )}
            </div>
          )}
          {tweet.embeddedLink && tweet.embeddedLink.size === "large" && (
            <>
              <AnchorNoPropagation
                href={tweet.embeddedLink.href ?? ""}
                className="relative mt-[12px] block max-h-[270px] w-fit overflow-hidden rounded-2xl border"
              >
                {tweet.embeddedLink.captionRaw && (
                  <div className="absolute bottom-[12px] left-[12px] right-[12px]">
                    <span className="inline-block h-[20px] whitespace-nowrap break-words rounded bg-black/70 px-1.5 text-[13px]">
                      {parse(tweet.embeddedLink.captionRaw, contentOptions)}
                    </span>
                  </div>
                )}
                <img
                  src={tweet.embeddedLink.thumbnail}
                  className="h-full object-cover"
                />
                {tweet.embeddedLink.isVideo && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-secondary/50">
                      <PlayButton />
                    </div>
                  </div>
                )}
              </AnchorNoPropagation>
              <AnchorNoPropagation
                className="text-sm text-muted-foreground hover:cursor-pointer hover:underline"
                href={tweet.embeddedLink.href ?? ""}
              >
                From {tweet.embeddedLink.domain}
              </AnchorNoPropagation>
            </>
          )}
          {tweet.embeddedLink && tweet.embeddedLink.size === "small" && (
            <div
              data-testid="card.wrapper"
              className="mt-[12px] flex divide-x overflow-hidden rounded-2xl border transition"
            >
              <div
                data-testid="card.layoutSmall.media"
                className="h-[129px] w-[129px] shrink-0"
              >
                <AnchorNoPropagation
                  href={tweet.embeddedLink.href ?? ""}
                  className="overflow-hidden bg-blue-500 transition"
                >
                  <div className="relative flex h-full w-full items-center justify-center bg-primary/10">
                    {tweet.embeddedLink.thumbnail ? (
                      <div className="relative h-full w-full">
                        <img
                          src={tweet.embeddedLink.thumbnail}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <PlayButton />
                        </div>
                      </div>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="size-[30px] max-w-full fill-current text-muted-foreground"
                      >
                        <g>
                          <path d="M1.998 5.5c0-1.38 1.119-2.5 2.5-2.5h15c1.381 0 2.5 1.12 2.5 2.5v13c0 1.38-1.119 2.5-2.5 2.5h-15c-1.381 0-2.5-1.12-2.5-2.5v-13zm2.5-.5c-.276 0-.5.22-.5.5v13c0 .28.224.5.5.5h15c.276 0 .5-.22.5-.5v-13c0-.28-.224-.5-.5-.5h-15zM6 7h6v6H6V7zm2 2v2h2V9H8zm10 0h-4V7h4v2zm0 4h-4v-2h4v2zm-.002 4h-12v-2h12v2z"></path>
                        </g>
                      </svg>
                    )}
                  </div>
                </AnchorNoPropagation>
              </div>
              <div className="flex grow items-center transition hover:bg-primary/[0.02]">
                <AnchorNoPropagation
                  href={tweet.embeddedLink.href ?? ""}
                  className="transition"
                >
                  <div
                    className="grid grow gap-1 p-[12px]"
                    data-testid="card.layoutSmall.detail"
                  >
                    <div
                      dir="auto"
                      className="text-[15px] leading-5 text-muted-foreground"
                    >
                      {tweet.embeddedLink.domain}
                    </div>
                    <div
                      dir="auto"
                      className="overflow-hidden whitespace-nowrap text-[15px] leading-5"
                    >
                      {tweet.embeddedLink.title}
                    </div>
                    <div
                      dir="auto"
                      className="line-clamp-2 text-[15px] leading-5 text-muted-foreground"
                    >
                      {tweet.embeddedLink.description}
                    </div>
                  </div>
                </AnchorNoPropagation>
              </div>
            </div>
          )}
        </div>
        <Interactions interactions={tweet.interactions} />
      </div>
    </div>
  );
};
