import uiConfig from "@acme/ui/config";

export default {
  presets: [uiConfig],
  content: ["./entrypoints/**/*.{ts,tsx}", ...uiConfig.content],
};
