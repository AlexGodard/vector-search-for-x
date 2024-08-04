import type { Config } from "tailwindcss";

import uiConfig from "@acme/ui/config";

export default {
  presets: [uiConfig],
  content: [
    ...uiConfig.content,
    "./entrypoints/**/*.{ts,tsx}",
    "./node_modules/@acme/ui/src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        chirp: [
          [
            "TwitterChirp",
            "Chirp",
            "-apple-system",
            "BlinkMacSystemFont",
            "Segoe UI",
            "Roboto",
            "Helvetica",
            "Arial",
            "sans-serif",
          ],
        ],
      },
    },
  },
} satisfies Config;
