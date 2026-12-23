import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: false,
  analysis: {
    enabled: false,
  },
  // A function, so that .env is loaded by the time it runs.
  manifest: () => ({
    permissions: ["storage", "identity"],
    name: "Vector Search for X (formerly Twitter)",
    oauth2: {
      // Google ties a client ID to one extension ID, so a copy you load
      // yourself needs its own for Drive sync (README § Google Drive sync).
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID
        ? process.env.GOOGLE_OAUTH_CLIENT_ID
        : process.env.NODE_ENV === "development"
          ? "20578513448-hg657aocmoe7bastbgj4g50g2pk9ot3k.apps.googleusercontent.com"
          : "20578513448-grsunfgq680dfh5886am1fp1e24vvcr9.apps.googleusercontent.com",
      scopes: ["https://www.googleapis.com/auth/drive.appdata"],
    },
  }),
  runner: {
    disabled: false,
    // chromiumProfile: "./.profile",
    keepProfileChanges: true,
    startUrls: ["https://x.com"],
  },
  zip: {
    exclude: ["**/*.js.map"],
  },
  vite: () => {
    return {
      build: {
        sourcemap: true,
        rollupOptions: {
          onwarn(warning, defaultHandler) {
            if (warning.code === "SOURCEMAP_ERROR") {
              return;
            }

            defaultHandler(warning);
          },
        },
      },
      plugins: [react()],
    };
  },
});
