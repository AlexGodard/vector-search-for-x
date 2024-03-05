import type { Config } from "tailwindcss";

import baseConfig from "@acme/tailwind-config";

export default {
  content: [...baseConfig.content],
  presets: [baseConfig],
  theme: {
    transparent: "transparent",
    current: "currentColor",
    extend: {
      fontFamily: {
        geist: ["Geist", "sans-serif"],
      },
    },
  },
} satisfies Config;
