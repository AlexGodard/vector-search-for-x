import { z } from "zod";

export const tweetSchema = z
  .object({
    href: z.string(),
    tweetId: z.string(),
    avatarUrl: z.string().url(),
    username: z.string(),
    displayName: z.string(),
    verified: z.boolean(),
    timestamp: z.string(),
    // It may just be a photo or a video, so it's optional
    content: z.string().optional(),
    interactions: z.object({
      replies: z.number().nonnegative(),
      likes: z.number().nonnegative(),
      bookmarks: z.number().nonnegative(),
      views: z.number().nonnegative(),
      retweets: z.number().nonnegative(),
    }),
    mediaElements: z.array(
      z.object({
        url: z.string().optional(),
        alt: z.string().optional(),
        src: z.string().url(),
        index: z.number(),
        type: z.enum(["photo", "video"]),
      }),
    ),
    repostedBy: z
      .object({
        displayName: z.string(),
        username: z.string(),
      })
      .optional(),
    likedBy: z
      .object({
        displayName: z.string(),
        username: z.string(),
      })
      .optional(),
    socialContext: z.string().optional(),
    isLongTweet: z.boolean(),
    quoteTweet: z
      .object({
        avatarUrl: z.string().url(),
        username: z.string(),
        displayName: z.string(),
        timestamp: z.string(),
        content: z.string(),
        mediaElements: z.array(
          z.object({
            url: z.string().optional(),
            alt: z.string().optional(),
            src: z.string().url(),
            index: z.number(),
            type: z.enum(["photo", "video"]),
          }),
        ),
        verified: z.boolean(),
      })
      .optional(),
    companyImage: z.string().url().optional(),
    embeddedLink: z
      .object({
        href: z.string().url().optional(),
        thumbnail: z.string().url(),
        caption: z.string().optional(),
        domain: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
      })
      .optional(),
    contentEmbedding: z.array(z.number()).optional(),
    isAd: z.boolean(),
  })
  .strict();

export type Tweet = z.infer<typeof tweetSchema>;
