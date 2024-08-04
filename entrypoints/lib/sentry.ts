import {
  BrowserClient,
  defaultStackParser,
  getDefaultIntegrations,
  makeFetchTransport,
  Scope,
} from "@sentry/browser";

import { version } from "../../package.json";
import { settingsItem } from "../../utils/storage";

// filter integrations that use the global variable
const integrations = getDefaultIntegrations({}).filter((defaultIntegration) => {
  return ![
    "BrowserApiErrors",
    "TryCatch",
    "Breadcrumbs",
    // "GlobalHandlers",
  ].includes(defaultIntegration.name);
});

function redactSearchQuery(url: string) {
  try {
    const urlObject = new URL(url);
    if (urlObject.searchParams.has("q")) {
      urlObject.searchParams.set("q", "[REDACTED]");
    }
    return urlObject.toString();
  } catch (error) {
    console.error("Invalid URL:", error);
    return url;
  }
}

const client = new BrowserClient({
  dsn: "SENTRY_DSN_REMOVED",
  transport: makeFetchTransport,
  stackParser: defaultStackParser,
  integrations: integrations,
  release: version,
  async beforeSend(event) {
    console.log("beforeSend", event);
    const settings = await settingsItem.getValue();
    if (true || settings.sendUsageStatistics) {
      if (event.message?.includes("Receiving end does not exist")) {
        return null;
      }
      if (event.request?.url) {
        event.request.url = redactSearchQuery(event.request.url);
      }
    }
    return null;
  },
  environment: process.env.NODE_ENV,
});

const scope = new Scope();
scope.setClient(client);

client.init(); // initializing has to be done after setting the client on the scope

export { scope as sentry };
