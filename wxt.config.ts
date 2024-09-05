import { sentryVitePlugin } from "@sentry/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: false,
  analysis: {
    enabled: false,
  },
  manifest: {
    permissions: ["storage", "identity"],
    name: "Vector Search for X (formerly Twitter)",
    // @ts-expect-error https://github.com/wxt-dev/wxt/issues/521
    oauth2: {
      client_id:
        process.env.NODE_ENV === "development"
          ? "20578513448-hg657aocmoe7bastbgj4g50g2pk9ot3k.apps.googleusercontent.com"
          : "20578513448-grsunfgq680dfh5886am1fp1e24vvcr9.apps.googleusercontent.com",
      scopes: ["https://www.googleapis.com/auth/drive.appdata"],
      key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAhQGivm72RqWTkuAWIZ1TlpwDxUJuOLeCHnPf20wMNevfqV9E6F3zO/IAhCTEPuh4rHzVgX6BJ4hHhPJFd0TgLX/JtTQxkDYNP+TO/JJ9rXeOxPsSIJiWRaFoxY5upilYv31+7pfiEFVzR4K0ziLXwO6DxA30kvnhDs5NrvM5FQRZVGSdjHd0PjjH6hnL2RWyU5TpCXI2vNkNicZKdV8AvZnIsqgpCroC4cliyF/Ol2JZTuKxE+APZ1QxGuW7bPtHfwlEojSaWWTQuNXLLaXXhECtY6HKEAyLH8Pa+osADFFWL0AJjD35JDyA64B09+4l5BG1q7Z3hq1nofl3LrI8SwIDAQAB",
    },
  },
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
      plugins: [
        react(),
        sentryVitePlugin({
          authToken: import.meta.env.VITE_SENTRY_AUTH_TOKEN,
          sourcemaps: {
            filesToDeleteAfterUpload: ["**/*.js.map"],
          },
          org: "alexandre-godard",
          project: "vector-search-for-x",
        }),
      ],
    };
  },
});
