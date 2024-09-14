import { z } from "zod";

const mediaElementSchema = z.object({
  url: z.string().optional(),
  alt: z.string().optional(),
  src: z.string().url(),
  index: z.number(),
  type: z.enum(["photo", "video"]),
  caption: z.string().optional(),
});
export const tweetSchema = z
  .object({
    savedAt: z.string().optional(),
    href: z.string(),
    tweetId: z.string(),
    avatarUrl: z.string().url(),
    handle: z.string(),
    displayName: z.string(),
    displayNameRaw: z.string(),
    verified: z.boolean(),
    silverVerified: z.boolean(),
    goldVerified: z.boolean(),
    isProtected: z.boolean(),
    timestamp: z.string(),
    // It may just be a photo or a video, so it's optional
    content: z.string().optional(),
    contentRaw: z.string().optional(),
    interactions: z.object({
      replies: z.number().nonnegative(),
      likes: z.number().nonnegative(),
      bookmarks: z.number().nonnegative(),
      views: z.number().nonnegative(),
      retweets: z.number().nonnegative(),
    }),
    mediaElements: z.array(mediaElementSchema),
    repostedBy: z
      .object({
        displayName: z.string(),
        handle: z.string(),
      })
      .optional(),
    likedBy: z
      .object({
        displayName: z.string(),
        handle: z.string(),
      })
      .optional(),
    socialContext: z.string().optional(),
    isLongTweet: z.boolean(),
    quoteTweet: z
      .object({
        avatarUrl: z.string().url(),
        handle: z.string(),
        displayName: z.string(),
        displayNameRaw: z.string(),
        timestamp: z.string(),
        content: z.string().optional(),
        contentRaw: z.string().optional(),
        mediaElements: z.array(mediaElementSchema),
        verified: z.boolean(),
        silverVerified: z.boolean(),
        goldVerified: z.boolean(),
        isLongTweet: z.boolean(),
        isProtected: z.boolean(),
      })
      .optional(),
    companyImage: z.string().url().optional(),
    embeddedLink: z
      .object({
        size: z.enum(["small", "large"]),
        href: z.string().optional(),
        thumbnail: z.string().url().optional(),
        caption: z.string().optional(),
        captionRaw: z.string().optional(),
        domain: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        isVideo: z.boolean(),
      })
      .optional(),
    "text-embedding-3-small": z.array(z.number()).optional(),
    "text-embedding-3-large": z.array(z.number()).optional(),
    isAd: z.boolean(),
    embeddingsUpdatedAt: z.string().optional(),
  })
  .strict();

export type Tweet = z.infer<typeof tweetSchema>;
