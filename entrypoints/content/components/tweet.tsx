import type { ReactElement } from "react";
import React, { Fragment } from "react";
import { PlayIcon } from "@radix-ui/react-icons";
import type { DOMNode, HTMLReactParserOptions } from "html-react-parser";
import parse, { attributesToProps, domToReact } from "html-react-parser";
import type { SetRequired } from "type-fest";

import { cn } from "@acme/ui";

import { useStorage } from "../../../hooks/useStorage";
import type { Tweet as TweetType } from "../../../shared/tweets";
import { compactNumber, formatCompactTimeAgo } from "../../../utils";
import { settingsItem } from "../../../utils/storage";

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
            return domToReact(domNode.children, options);
          }
          if (domNode.tagName === "svg" || domNode.tagName === "img") {
            const element = domToReact([domNode]) as React.ReactElement;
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
                domNode.tagName === "svg" ? "h-[18.75px]" : "h-[14px]",
              ),
            });
          }
          // Ensure all elements stay inline
          if (domNode.tagName === "div") {
            const props = attributesToProps(domNode.attribs);
            return (
              <span {...props} style={{ display: "inline", ...props.style }}>
                {domToReact(domNode.children, options)}
              </span>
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
        const props = attributesToProps(domNode.attribs);
        if (domNode.name === "a") {
          let href = props.href;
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
              {domToReact(domNode.children, contentOptions)}
            </a>
          );
        }
        if (domNode.name === "img") {
          return (
            <img
              {...props}
              className="mx-[0.075rem] inline-block size-[18px] align-[-20%]"
            />
          );
        }
        // For other elements, keep their original structure
        return domToReact(domNode, contentOptions) as ReactElement;
      }
      return domNode;
    },
  };
  const ignoreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
  };
  const renderMediaElement = (
    mediaElement: TweetType["mediaElements"][0],
    numElements: number,
  ) => {
    let maxImageHeight = "h-[510px] mx-auto";
    if (numElements > 1) {
      maxImageHeight = "max-h-[160px] aspect-[5/3] w-full";
    }
    const className = cn("h-full object-cover", maxImageHeight);
    if (mediaElement.type === "photo") {
      return (
        <a
          href={"https://x.com" + mediaElement.url}
          target="_blank"
          onClick={ignoreClick}
        >
          <img src={mediaElement.src} className={className} />
        </a>
      );
    }
    return (
      <a
        href={mediaElement.url}
        target="_blank"
        className="relative block bg-black"
        onClick={ignoreClick}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-secondary/50">
            <PlayIcon className="h-[32px] w-[32px] text-primary" />
          </div>
        </div>
        <img src={mediaElement.src} className={className} />
        <div className="absolute bottom-[12px] left-[12px] right-[12px]">
          <span className="inline-block h-[20px] whitespace-nowrap break-words rounded bg-black/70 px-1.5 text-[13px] text-white">
            {mediaElement.caption}
          </span>
        </div>
      </a>
    );
  };
  const renderQuoteTweetMedia = (
    mediaElements: TweetType["mediaElements"],
    isCompact: boolean,
  ) => {
    if (mediaElements.length === 0) return null;

    const gridClassName = cn("grid gap-0.5 overflow-hidden rounded-md", {
      "grid-cols-1": mediaElements.length === 1,
      "grid-cols-2": mediaElements.length >= 2,
      "grid-rows-2": mediaElements.length >= 3,
    });

    const containerClassName = isCompact
      ? "mr-[12px] size-[100px] flex-shrink-0 ml-[12px] mb-[12px] rounded-2xl overflow-hidden"
      : "mt-2 w-full max-h-[300px] pt-2";

    return (
      <div className={cn(gridClassName, containerClassName)}>
        {mediaElements.slice(0, 4).map((mediaElement, index) => (
          <div key={index} className="relative h-full w-full">
            <img
              src={mediaElement.src}
              alt=""
              className="h-full w-full object-cover"
            />
            {mediaElement.type === "video" && (
              <div className="absolute inset-0 flex items-center justify-center">
                <PlayIcon className="h-6 w-6 text-white" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const mainTweetHasMedia = tweet.mediaElements.length > 0;

  console.log(tweet.mediaElements);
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
      <div className="mr-[8px]">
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
      <div className="w-full break-words pb-[12px] text-[15px] leading-[20px]">
        <div className="mb-0.5 flex flex-shrink flex-row align-baseline text-muted-foreground">
          <a
            href={"https://x.com/" + tweet.handle}
            className="group"
            target="_blank"
            onClick={ignoreClick}
          >
            <span className="font-bold text-primary group-hover:underline">
              {renderDisplayName(tweet.displayNameRaw, tweet)}
            </span>
          </a>
          <a
            href={"https://x.com/" + tweet.handle}
            target="_blank"
            onClick={ignoreClick}
          >
            <span className="ml-1 text-muted-foreground">@{tweet.handle}</span>
          </a>
          <span className="px-1">·</span>
          <a
            href={"https://x.com/" + tweet.handle + "/status/" + tweet.tweetId}
            target="_blank"
            className="whitespace-nowrap break-words hover:underline"
            onClick={ignoreClick}
          >
            {formatCompactTimeAgo(new Date(tweet.timestamp))}
          </a>
          {settings.data?.displayScores && (
            <>
              <span className="px-1">·</span>
              <span className="text-muted-foreground">
                {tweet.score ? `${tweet.score.toFixed(2)}` : ""}
              </span>
            </>
          )}
        </div>
        <div className="inline whitespace-pre-wrap font-normal [&>div]:inline-flex [&>div]:leading-3">
          {parse(tweet.contentRaw, contentOptions)}
          {tweet.isLongTweet && (
            <a
              className="block text-[rgb(29,155,240)] hover:underline"
              target="_blank"
              href={
                "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId
              }
              onClick={ignoreClick}
            >
              Show more
            </a>
          )}
        </div>
        {tweet.mediaElements.length > 0 && tweet.mediaElements.length <= 2 && (
          <div
            className={cn(
              "mt-[12px] w-fit overflow-hidden rounded-[16px] border",
              {
                "grid grid-cols-2 gap-0.5": tweet.mediaElements.length === 2,
              },
            )}
          >
            {tweet.mediaElements.map((mediaElement, index) => (
              <Fragment key={index}>
                {mediaElement.type === "photo" && (
                  <a
                    href={"https://x.com" + mediaElement.url}
                    target="_blank"
                    onClick={ignoreClick}
                  >
                    <img
                      src={mediaElement.src}
                      className="h-full max-h-[510px] w-full object-cover"
                    />
                  </a>
                )}
                {mediaElement.type === "video" && (
                  <a
                    href={
                      "https://x.com/" +
                      tweet.handle +
                      "/status/" +
                      tweet.tweetId
                    }
                    target="_blank"
                    className="relative block"
                    onClick={ignoreClick}
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="flex size-14 items-center justify-center rounded-full bg-secondary/50">
                        <PlayIcon className="h-[32px] w-[32px] text-primary" />
                      </div>
                    </div>
                    <img
                      src={mediaElement.src}
                      className="h-full max-h-[510px] object-cover"
                    />
                    {mediaElement.caption && (
                      <div className="absolute bottom-[12px] left-[12px] right-[12px] h-[20px]">
                        <span className="inline-block break-words rounded bg-black/70 px-1.5 text-[13px] text-white">
                          {parse(mediaElement.caption, contentOptions)}
                        </span>
                      </div>
                    )}
                  </a>
                )}
              </Fragment>
            ))}
          </div>
        )}
        {tweet.mediaElements.length === 3 && (
          <div className="mt-[12px] grid w-fit grid-cols-2 gap-0.5 overflow-hidden rounded-[16px] border">
            <div className="col-span-1 row-span-2">
              {/* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */}
              {renderMediaElement(tweet.mediaElements[0]!, 3)}
            </div>
            <div className="col-span-1 row-span-1">
              {/* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */}
              {renderMediaElement(tweet.mediaElements[1]!, 4)}
            </div>
            <div className="col-span-1 row-span-1">
              {/* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */}
              {renderMediaElement(tweet.mediaElements[2]!, 5)}
            </div>
          </div>
        )}
        {tweet.mediaElements.length > 3 && (
          <div className="mt-[12px] grid max-h-[320px] w-fit grid-cols-2 gap-0.5 overflow-hidden rounded-[16px] border">
            {tweet.mediaElements
              .filter((_, index) => index % 2 === 0)
              .slice(0, 2)
              .map((mediaElement, index) => (
                <Fragment key={index}>
                  {renderMediaElement(mediaElement, tweet.mediaElements.length)}
                </Fragment>
              ))}
            {tweet.mediaElements
              .filter((_, index) => index % 2 === 1)
              .slice(0, 2)
              .map((mediaElement, index) => (
                <Fragment key={index}>
                  {renderMediaElement(mediaElement, tweet.mediaElements.length)}
                </Fragment>
              ))}
          </div>
        )}
        {tweet.quoteTweet && (
          <div
            className="mt-[12px] overflow-hidden rounded-2xl border transition hover:cursor-pointer hover:bg-primary/[0.02]"
            onClick={(e) => {
              e.stopPropagation();
              return window.open(
                "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId,
                "_blank",
              );
            }}
          >
            <div className="whitespace-pre-wrap">
              <div className="flex w-full items-center p-3 pb-1 text-muted-foreground">
                <img
                  src={tweet.quoteTweet.avatarUrl}
                  className="mr-1 size-7 rounded-full"
                />
                <a
                  href={"https://x.com/" + tweet.quoteTweet.handle}
                  className="group overflow-x-clip whitespace-nowrap"
                  target="_blank"
                  onClick={ignoreClick}
                >
                  <span className="break-words font-bold text-primary group-hover:underline">
                    {renderDisplayName(
                      tweet.quoteTweet.displayNameRaw,
                      tweet.quoteTweet,
                    )}
                  </span>
                </a>
                <a
                  href={"https://x.com/" + tweet.quoteTweet.handle}
                  target="_blank"
                  onClick={ignoreClick}
                >
                  <span className="ml-1">@{tweet.quoteTweet.handle}</span>
                </a>
                <span className="px-1">·</span>
                <a
                  href={
                    "https://x.com/" + tweet.handle + "/status/" + tweet.tweetId
                  }
                  className="whitespace-nowrap break-words hover:underline"
                  target="_blank"
                  onClick={ignoreClick}
                >
                  {formatCompactTimeAgo(new Date(tweet.quoteTweet.timestamp))}
                </a>
              </div>
              {mainTweetHasMedia ? (
                <div className="mt-[8px] flex items-start">
                  {renderQuoteTweetMedia(tweet.quoteTweet.mediaElements, true)}
                  <div className="flex-grow">
                    {tweet.quoteTweet.contentRaw &&
                      parse(tweet.quoteTweet.contentRaw, contentOptions)}
                    {tweet.quoteTweet.isLongTweet && (
                      <a
                        className="block text-[rgb(29,155,240)] hover:underline"
                        target="_blank"
                        href={`https://x.com/${tweet.handle}/status/${tweet.tweetId}`}
                        onClick={ignoreClick}
                      >
                        Show more
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    {tweet.quoteTweet.contentRaw && (
                      <div className="mt- px-3">
                        {parse(tweet.quoteTweet.contentRaw, contentOptions)}
                      </div>
                    )}
                    {tweet.quoteTweet.isLongTweet && (
                      <a
                        className="block text-[rgb(29,155,240)] hover:underline"
                        target="_blank"
                        href={`https://x.com/${tweet.handle}/status/${tweet.tweetId}`}
                        onClick={ignoreClick}
                      >
                        Show more
                      </a>
                    )}
                  </div>
                  {renderQuoteTweetMedia(tweet.quoteTweet.mediaElements, false)}
                </>
              )}
            </div>
          </div>
        )}
        {tweet.embeddedLink && tweet.embeddedLink.size === "large" && (
          <>
            <a
              href={tweet.embeddedLink.href}
              target="_blank"
              onClick={ignoreClick}
              className="relative mt-[12px] block overflow-hidden rounded-2xl border"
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
                className="h-full max-h-[510px] object-cover"
              />
              {tweet.embeddedLink.isVideo && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex size-14 items-center justify-center rounded-full bg-secondary/50">
                    <PlayIcon className="h-[32px] w-[32px] text-primary" />
                  </div>
                </div>
              )}
            </a>
            <a
              className="text-sm text-muted-foreground hover:cursor-pointer hover:underline"
              href={tweet.embeddedLink.href}
              target="_blank"
              onClick={ignoreClick}
            >
              From {tweet.embeddedLink.domain}
            </a>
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
              <a
                href={tweet.embeddedLink.href}
                rel="noopener noreferrer nofollow"
                target="_blank"
                role="link"
                tabIndex={-1}
                className="overflow-hidden bg-blue-500 transition"
                onClick={ignoreClick}
              >
                <div className="flex h-full w-full items-center justify-center bg-primary/10">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-[30px] max-w-full fill-current text-muted-foreground"
                  >
                    <g>
                      <path d="M1.998 5.5c0-1.38 1.119-2.5 2.5-2.5h15c1.381 0 2.5 1.12 2.5 2.5v13c0 1.38-1.119 2.5-2.5 2.5h-15c-1.381 0-2.5-1.12-2.5-2.5v-13zm2.5-.5c-.276 0-.5.22-.5.5v13c0 .28.224.5.5.5h15c.276 0 .5-.22.5-.5v-13c0-.28-.224-.5-.5-.5h-15zM6 7h6v6H6V7zm2 2v2h2V9H8zm10 0h-4V7h4v2zm0 4h-4v-2h4v2zm-.002 4h-12v-2h12v2z"></path>
                    </g>
                  </svg>
                </div>
              </a>
            </div>
            <div className="flex grow items-center transition hover:bg-primary/[0.02]">
              <a
                href={tweet.embeddedLink.href}
                rel="noopener noreferrer nofollow"
                target="_blank"
                role="link"
                className="transition"
                onClick={ignoreClick}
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
                  <div dir="auto" className="text-[15px] leading-5">
                    {tweet.embeddedLink.title}
                  </div>
                  <div
                    dir="auto"
                    className="line-clamp-2 text-[15px] leading-5 text-muted-foreground"
                  >
                    {tweet.embeddedLink.description}
                  </div>
                </div>
              </a>
            </div>
          </div>
        )}
        <div className="mt-[12px] flex w-full max-w-[600px] justify-between gap-1 text-[13px] leading-4 text-muted-foreground [&>div]:h-[20px]">
          <div className="flex-1 flex-row justify-start">
            <div>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="user-select-none relative inline-block size-5 max-w-full fill-current"
              >
                <g>
                  <path d="M1.751 10c0-4.42 3.584-8 8.005-8h4.366c4.49 0 8.129 3.64 8.129 8.13 0 2.96-1.607 5.68-4.196 7.11l-8.054 4.46v-3.69h-.067c-4.49.1-8.183-3.51-8.183-8.01zm8.005-6c-3.317 0-6.005 2.69-6.005 6 0 3.37 2.77 6.08 6.138 6.01l.351-.01h1.761v2.3l5.087-2.81c1.951-1.08 3.163-3.13 3.163-5.36 0-3.39-2.744-6.13-6.129-6.13H9.756z"></path>
                </g>
              </svg>
              <span className="px-1 align-middle">
                {tweet.interactions.replies
                  ? compactNumber(tweet.interactions.replies).toString()
                  : ""}
              </span>
            </div>
          </div>
          <div className="flex-1 flex-row justify-start">
            <div>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="user-select-none relative inline-block size-5 max-w-full fill-current"
              >
                <g>
                  <path d="M4.5 3.88l4.432 4.14-1.364 1.46L5.5 7.55V16c0 1.1.896 2 2 2H13v2H7.5c-2.209 0-4-1.79-4-4V7.55L1.432 9.48.068 8.02 4.5 3.88zM16.5 6H11V4h5.5c2.209 0 4 1.79 4 4v8.45l2.068-1.93 1.364 1.46-4.432 4.14-4.432-4.14 1.364-1.46 2.068 1.93V8c0-1.1-.896-2-2-2z"></path>
                </g>
              </svg>
              <span className="px-1 align-middle">
                {tweet.interactions.retweets
                  ? compactNumber(tweet.interactions.retweets).toString()
                  : ""}
              </span>
            </div>
          </div>
          <div className="flex-1 flex-row justify-start">
            <div>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="user-select-none relative inline-block size-5 max-w-full fill-current"
              >
                <g>
                  <path d="M16.697 5.5c-1.222-.06-2.679.51-3.89 2.16l-.805 1.09-.806-1.09C9.984 6.01 8.526 5.44 7.304 5.5c-1.243.07-2.349.78-2.91 1.91-.552 1.12-.633 2.78.479 4.82 1.074 1.97 3.257 4.27 7.129 6.61 3.87-2.34 6.052-4.64 7.126-6.61 1.111-2.04 1.03-3.7.477-4.82-.561-1.13-1.666-1.84-2.908-1.91zm4.187 7.69c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z"></path>
                </g>
              </svg>
              <span className="px-1 align-middle">
                {tweet.interactions.likes
                  ? compactNumber(tweet.interactions.likes).toString()
                  : ""}
              </span>
            </div>
          </div>
          <div className="flex-1 flex-row justify-start">
            <div>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="user-select-none relative inline-block size-5 max-w-full fill-current"
              >
                <g>
                  <path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"></path>
                </g>
              </svg>
              <span className="px-1 align-middle">
                {tweet.interactions.views
                  ? compactNumber(tweet.interactions.views).toString()
                  : ""}
              </span>
            </div>
          </div>
          <div className="flex-1 flex-row justify-start">
            <div>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="user-select-none relative inline-block size-5 max-w-full fill-current"
              >
                <g>
                  <path d="M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5zM6.5 4c-.276 0-.5.22-.5.5v14.56l6-4.29 6 4.29V4.5c0-.28-.224-.5-.5-.5h-11z"></path>
                </g>
              </svg>
              <span className="px-1 align-middle"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
