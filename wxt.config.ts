import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: false,
  manifest: {
    permissions: ["storage"],
    name: "Vector Search for X (formerly Twitter)",
  },
  runner: {
    disabled: false,
    startUrls: ["https://x.com"],
    keepProfileChanges: true,
    chromiumArgs: ["--user-data-dir=./chrome-data"],
  },
  vite: () => ({
    build: {
      sourcemap: false,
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
  }),
});
