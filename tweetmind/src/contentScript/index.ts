import { z } from 'zod'

let timelineResponse
const tweetSchema = z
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
        type: z.enum(['photo', 'video']),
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
            type: z.enum(['photo', 'video']),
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
  })
  .strict()

function convertKStringToNumber(str: string) {
  // Check if the string ends with 'K'
  if (str.toUpperCase().endsWith('K')) {
    // Remove the 'K' and convert the remaining string to a number
    const numberWithoutK = parseFloat(str.slice(0, -1))
    // Multiply by 1000 to convert from 'K' to the full number
    return numberWithoutK * 1000
  }
  // If the string does not end with 'K', just convert it to a number
  return parseFloat(str)
}

const waitForElementInsideParent = (
  parentElement: Element,
  selector: string,
): Promise<Element | null> => {
  return new Promise((resolve, reject) => {
    // Check if the element is already present
    const existingElement = parentElement.querySelector(selector)
    if (existingElement) {
      resolve(existingElement)
      return
    }

    // If not, use a MutationObserver to wait for changes
    const observer = new MutationObserver((mutations, obs) => {
      const foundElement = parentElement.querySelector(selector)
      if (foundElement) {
        resolve(foundElement)
        obs.disconnect() // Stop observing once the element is found
      }
    })

    observer.observe(parentElement, {
      childList: true,
      subtree: true,
    })

    // Optional: Add a timeout to reject if the element doesn't appear within a certain timeframe
    setTimeout(() => {
      observer.disconnect()
      reject(
        new Error(
          'Element did not appear within expected time: ' + selector + ' in ' + parentElement,
        ),
      )
    }, 3000) // 10 seconds timeout for example
  })
}

const parseTweetElement = async (tweetElement: Element) => {
  const regex = new RegExp('UserAvatar-Container-.*')
  const allElements = Array.from(tweetElement.querySelectorAll('[data-testid]'))
  const matchedElement = allElements.find((el) => regex.test(el.getAttribute('data-testid') || ''))
  if (matchedElement) {
    await waitForElementInsideParent(matchedElement, 'img')
  }

  const avatarUrl = (matchedElement?.querySelector('img') as HTMLImageElement | null)?.src
  const username = tweetElement
    .querySelector('[data-testid="User-Name"] a')
    ?.getAttribute('href')
    ?.replace('/', '')
  const displayName = tweetElement.querySelector(
    '[data-testid="User-Name"] div[dir="ltr"]',
  )?.textContent
  const timestamp = tweetElement.querySelector('time')?.dateTime
  const content = tweetElement.querySelector('[data-testid="tweetText"]')?.textContent
  const interactionsElement = tweetElement.querySelector('div[role="group"]')

  const replies = parseInt(tweetElement.querySelector('[data-testid="reply"]')?.textContent || '0')
  const likes = parseInt(tweetElement.querySelector('[data-testid="like"]')?.textContent || '0')
  const retweets = parseInt(
    tweetElement.querySelector('[data-testid="retweet"]')?.textContent || '0',
  )
  const bookmarks = parseInt(
    tweetElement.querySelector('[data-testid="bookmark"]')?.textContent || '0',
  )

  const viewsAsString = interactionsElement?.querySelectorAll(
    '[data-testid="app-text-transition-container"]',
  )?.[3]?.textContent
  const views = viewsAsString ? convertKStringToNumber(viewsAsString) : 0

  const verified = Boolean(tweetElement.querySelector('[data-testid="icon-verified"]'))

  // Extracting social context to determine likedBy and repostedBy
  const socialContextElement = tweetElement.querySelector('[data-testid="socialContext"]')
  let socialContextText = socialContextElement?.textContent || ''
  let likedByDisplayName = null
  let likedByUsername = null
  let repostedByDisplayName = null
  let repostedByHandle = null

  // Distinguishing between liked and reposted based on the text content
  if (socialContextText.includes('liked')) {
    likedByDisplayName = socialContextText.replace(' liked', '')
    likedByUsername = tweetElement?.querySelector('a')?.getAttribute('href')?.replace('/', '')
  } else if (socialContextText.includes('reposted')) {
    repostedByDisplayName = socialContextText.replace(' reposted', '')
    repostedByHandle = tweetElement?.querySelector('a')?.getAttribute('href')?.replace('/', '')
  }

  // await new Promise((resolve) => setTimeout(resolve, 1000))

  const tweetPhotosElements = tweetElement.querySelectorAll('[data-testid="tweetPhoto"]')
  let mediaElements = []
  for (const [index, tweetPhotoElement] of Array.from(tweetPhotosElements).entries()) {
    const mediaElement = await Promise.race([
      waitForElementInsideParent(tweetPhotoElement, 'img'),
      waitForElementInsideParent(tweetPhotoElement, 'video'),
    ]).catch((error) => {
      console.error('Error waiting for media element', error)
      console.log(tweetPhotoElement, content)
    })

    if (mediaElement?.tagName === 'IMG') {
      const imageUrl = mediaElement?.closest('a')?.getAttribute('href')
      const imageSrc = mediaElement?.getAttribute('src')
      const imageAltText = mediaElement?.getAttribute('alt')
      mediaElements.push({
        url: imageUrl,
        alt: imageAltText,
        src: imageSrc,
        index,
        type: 'photo',
      })
    }

    if (mediaElement?.tagName === 'VIDEO') {
      const videoThumbnail = mediaElement?.getAttribute('poster')

      // Getting the source URL from the video element directly
      const videoUrl = mediaElement?.getAttribute('src')
      const videoSrc = mediaElement?.querySelector('source')?.getAttribute('src')
      mediaElements.push({
        src: videoSrc || videoUrl,
        thumbnail: videoThumbnail,
        index,
        type: 'video',
      })
    }
  }

  const clickableLinks = tweetElement.querySelectorAll('div[role="link"]')
  let companyImage
  let quoteTweet
  if (clickableLinks?.[0]?.querySelector('img[draggable="false"]')) {
    // @ts-ignore
    companyImage = clickableLinks[0].querySelector('img[draggable="false"]')!.src
  } else if (
    clickableLinks?.[0] &&
    !clickableLinks[0].getAttribute('data-testid')?.includes('tweet-text-show-more-link')
  ) {
    // It's a quoted tweet... Let's parse everything again
    // There are no interactions though
    const quotedTweetElement = clickableLinks[0]
    await waitForElementInsideParent(quotedTweetElement, 'img').catch((error) => {
      console.error('Error waiting for quoted tweet avatar', error, quotedTweetElement)
    })
    const avatarUrl = (quotedTweetElement.querySelector('img') as HTMLImageElement | null)?.src
    const usernameSpans = quotedTweetElement.querySelectorAll('[data-testid="User-Name"] span')
    const username = usernameSpans[usernameSpans.length - 2]?.textContent
    const displayName = quotedTweetElement.querySelector(
      '[data-testid="User-Name"] div[dir="ltr"]',
    )?.textContent
    const timestamp = quotedTweetElement.querySelector('time')?.dateTime
    const content = quotedTweetElement.querySelector('[data-testid="tweetText"]')?.textContent
    const verified = Boolean(quotedTweetElement.querySelector('[data-testid="icon-verified"]'))
    const quotedTweetPhotosElements = quotedTweetElement.querySelectorAll(
      '[data-testid="tweetPhoto"]',
    )
    let quoteTweetMediaElements = []
    for (const [index, tweetPhotoElement] of Array.from(quotedTweetPhotosElements).entries()) {
      const mediaElement = await Promise.race([
        waitForElementInsideParent(tweetPhotoElement, 'img'),
        waitForElementInsideParent(tweetPhotoElement, 'video'),
      ])

      if (mediaElement?.tagName === 'IMG') {
        const imageUrl = mediaElement?.closest('a')?.getAttribute('href')
        const imageSrc = mediaElement?.getAttribute('src')
        const imageAltText = mediaElement?.getAttribute('alt')
        quoteTweetMediaElements.push({
          url: imageUrl,
          alt: imageAltText,
          src: imageSrc,
          index,
          type: 'photo',
        })
      }
      if (mediaElement?.tagName === 'VIDEO') {
        const videoThumbnail = mediaElement?.getAttribute('poster')

        // Getting the source URL from the video element directly
        const videoUrl = mediaElement?.getAttribute('src')
        const videoSrc = mediaElement?.querySelector('source')?.getAttribute('src')
        quoteTweetMediaElements.push({
          src: videoSrc || videoUrl,
          thumbnail: videoThumbnail,
          index,
          type: 'video',
        })
      }
    }
    quoteTweet = {
      avatarUrl,
      username,
      displayName,
      timestamp,
      content,
      mediaElements: quoteTweetMediaElements,
      verified,
    }
  }

  const cardWrapper = tweetElement.querySelector('[data-testid="card.wrapper"]')
  let embeddedLink
  if (cardWrapper && !cardWrapper.querySelector('[data-testid="cardPoll"]')) {
    const smallMedia = cardWrapper.querySelector('[data-testid="card.layoutSmall.media"]')
    if (smallMedia) {
      const thumbnailEl = await waitForElementInsideParent(cardWrapper, 'img').catch((error) => {
        console.error('Error waiting for thumbnail', error, cardWrapper)
      })
      const thumbnail = thumbnailEl?.getAttribute('src')
      const meta = (smallMedia.nextSibling as HTMLElement).querySelectorAll('span')
      console.log(meta)
      const domain = meta[0]?.textContent
      const title = meta[2]?.textContent
      const description = meta[4]?.textContent
      embeddedLink = {
        href: cardWrapper.querySelector('a')?.getAttribute('href'),
        thumbnail,
        domain,
        title,
        description,
        type: 'embed',
      }
    } else {
      await waitForElementInsideParent(cardWrapper, 'img').catch((error) => {
        console.error('Error waiting for thumbnailsdsss', error, cardWrapper)
      })
      const href = cardWrapper.querySelector('a')?.getAttribute('href')
      const thumbnail = cardWrapper.querySelector('img')?.getAttribute('src')
      const caption = cardWrapper.querySelector('span')?.textContent

      embeddedLink = {
        href,
        thumbnail,
        caption,
      }
    }
  }

  const href = tweetElement.querySelector('a > time')?.parentElement?.getAttribute('href')
  const tweetId = href?.split('/')?.pop()

  return {
    href,
    tweetId,
    avatarUrl,
    username,
    displayName,
    timestamp,
    content,
    interactions: {
      replies,
      likes,
      bookmarks,
      views,
      retweets,
    },
    verified,
    mediaElements,
    likedBy: likedByUsername
      ? { displayName: likedByDisplayName, username: likedByUsername }
      : undefined,
    repostedBy: repostedByHandle
      ? { displayName: repostedByDisplayName, username: repostedByHandle }
      : undefined,
    socialContext: socialContextText,
    isLongTweet: Boolean(tweetElement.querySelector('[data-testid="tweet-text-show-more-link"]')),
    quoteTweet,
    companyImage,
    embeddedLink,
  }
}

// Function to handle the extraction of tweets from the page
async function handleTweet(tweetNode: Element) {
  // Loop through each tweet element and log its content
  const tweetData = await parseTweetElement(tweetNode)
  try {
    // Validate the data
    const tweet = tweetSchema.parse(tweetData)
    await saveOrUpdateTweet(tweet) // Save the tweet to IndexedDB
  } catch (error) {
    if (error instanceof z.ZodError && error.errors.length < 4) {
      console.error('Validation failed', error, tweetData)
    }
  }

  // const tweetsById = new Map()

  // timelineResponse.data.home.home_timeline_urt.instructions[0].entries.forEach((tweet) => {
  //   tweetsById.set(tweet.sortIndex, tweet)
  // })
  console.log(`Tweet found`, tweetData)

  // Here you can add code to store the tweet's information,
  // or send it to your background script for storage/synchronization.
}

// MutationObserver to observe changes in the page and detect when new tweets are loaded
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    // Check if the mutation added any nodes
    if (mutation.addedNodes && mutation.addedNodes.length > 0) {
      mutation.addedNodes.forEach((node) => {
        // Ensure the node is an element (nodeType === 1) to use getAttribute
        if (
          node.nodeType === 1 &&
          node instanceof Element &&
          node.getAttribute('data-testid') === 'cellInnerDiv'
        ) {
          const tweet = node.querySelector('[data-testid="tweet"]')
          if (tweet) {
            handleTweet(tweet)
          }
          // Here you can call handleTweets or any other function to process the node
        }
      })
    }
  })
})

// contentScript.ts

function waitForElement(selector: string, timeout = 30000): Promise<Element | null> {
  return new Promise((resolve, reject) => {
    // Check if the element is already in the DOM
    let element = document.querySelector(selector)
    if (element) {
      return resolve(element)
    }

    // Polling - Check for the element at intervals
    const interval = 100 // milliseconds
    const startTime = Date.now()

    const observer = new MutationObserver((mutations, obs) => {
      element = document.querySelector(selector)
      if (element) {
        resolve(element)
        obs.disconnect() // Stop observing when the element is found
        return
      } else if (Date.now() - startTime > timeout) {
        obs.disconnect() // Stop observing after timeout
        resolve(null) // Resolve with null to indicate timeout
      }
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
  })
}

// Usage
observer.observe(document.body, {
  childList: true, // observe direct children
  subtree: true, // and lower descendants too
  attributes: false, // no need to observe attribute changes for this task
})

// inject injected script
/*var s = document.createElement('script')
s.src = chrome.runtime.getURL('injected.js')
s.onload = function () {
  console.log("Let's gooooooooo, injected")
  // Once the script is loaded and ready
  chrome.runtime.sendMessage({ injectedScriptLoaded: true })
  this.remove()
}
;(document.head || document.documentElement).appendChild(s)

// receive message from injected script
window.addEventListener('message', function (e) {
  if (e.data.type === 'xhr') {
    timelineResponse = JSON.parse(e.data.data)
  }
  console.log('content script received:', e.data.type, e.data.data)
})*/

const DB_NAME = 'tweetsDatabase'
const STORE_NAME = 'tweets'
const DB_VERSION = 1 // Use a higher version number if you're updating the database structure

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains('tweets')) {
        db.createObjectStore(STORE_NAME, { keyPath: 'tweetId' })
      }
    }

    request.onerror = () => {
      reject('Database failed to open')
    }

    request.onsuccess = () => {
      resolve(request.result)
    }
  })
}

async function saveOrUpdateTweet(tweetData: any): Promise<void> {
  const db = await openDatabase()
  const transaction = db.transaction(['tweets'], 'readwrite')
  const store = transaction.objectStore('tweets')
  return new Promise((resolve, reject) => {
    const request = store.put(tweetData) // `put` adds or updates based on `tweetId`
    request.onsuccess = () => {
      console.log('Tweet saved or updated successfully:', tweetData)
      resolve()
    }
    request.onerror = () => {
      console.error('Error saving or updating tweet:', request.error)
      reject(request.error)
    }
  })
}
