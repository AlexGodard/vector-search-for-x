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
  },
  vite: () => ({
    plugins: [react()],
  }),
});
