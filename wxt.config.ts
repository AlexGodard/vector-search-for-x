import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: false,
  analysis: {
    enabled: true,
  },
  manifest: {
    permissions: ["storage"],
    name: "Vector Search for X (formerly Twitter)",
  },
  runner: {
    disabled: false,
    startUrls: ["https://x.com"],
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
