# Vector Search for X

A Chrome extension that saves the posts you scroll past on X (formerly
Twitter) and lets you search them by meaning, not only by exact words.

- Posts are stored in your browser, in IndexedDB.
- Search uses OpenAI embeddings, with your own API key.
- Results appear on X's search page (under the Top tab), in the extension's
  popup and in Chrome's side panel.
- Optional sync between devices through your own Google Drive.

It is also on the
[Chrome Web Store](https://chromewebstore.google.com/detail/vector-search-for-x-forme/bplhnokolnfjfnmokjidafhjeapfcceg).

**Status.** Written in 2024 and not actively maintained. It reads posts from
X's page markup, so a change to that markup can stop it from saving posts.

## Run it

You need [Node.js](https://nodejs.org) 22 or later and
[pnpm](https://pnpm.io) 10.

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `.output/chrome-mv3` folder.
3. Open [x.com](https://x.com) and scroll. A green check mark appears on each
   post that is saved.
4. Click the extension's icon, then **Settings**. Enter an
   [OpenAI API key](https://platform.openai.com/account/api-keys) and choose an
   embedding model.
5. Search from the popup, or search on X and open **Vector Search** under the
   Top tab.

`pnpm dev` starts a separate Chrome with the extension loaded and reloads it
when you change the code.

## Where your data goes

- **OpenAI**: the text of the posts you save and of your searches, to create
  embeddings, once you choose an embedding model.
- **Google Drive**: your saved posts, only if you enable sync. They go to a
  hidden folder of your own Drive that only this extension can read.
- **Usage events**: none, unless you set an [Axiom](https://axiom.co) dataset
  and token in `.env` (see `.env.example`).

Your OpenAI key is kept in Chrome's synced extension storage.

## Google Drive sync

Google ties an OAuth client ID to one extension ID, so sync does not work in a
copy you load yourself until you create your own:

1. In the [Google Cloud console](https://console.cloud.google.com), enable the
   Google Drive API and create an OAuth client of type **Chrome Extension**
   with the ID shown for your copy in `chrome://extensions`.
2. Copy `.env.example` to `.env`, set `GOOGLE_OAUTH_CLIENT_ID`, and build again.

## Code

Built with [WXT](https://wxt.dev), React and Tailwind CSS.

| Path                                    | What it does                                          |
| :-------------------------------------- | :---------------------------------------------------- |
| `entrypoints/capture_tweets.content.ts` | Reads each post on the page and saves it.             |
| `entrypoints/content/`                  | The search panel on X, and the popup's interface.     |
| `entrypoints/background/`               | Runs the database and Drive sync for the other parts. |
| `utils/tweets-repo.ts`                  | Storage, embeddings and vector search.                |
| `utils/drive-storage.ts`                | Google Drive sync.                                    |

`pnpm typecheck` checks the types and `pnpm format` formats the code.

## History

This code comes from a private monorepo. The commits that touched the extension
were kept, without environment files, API keys, build output and X's Chirp
font, so some old commits do not build on their own.

## License

[MIT](LICENSE)
