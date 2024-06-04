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

const client = new BrowserClient({
  dsn: "SENTRY_DSN_REMOVED",
  transport: makeFetchTransport,
  stackParser: defaultStackParser,
  integrations: integrations,
  release: version,
  async beforeSend(event) {
    const settings = await settingsItem.getValue();
    if (settings.sendUsageStatistics) {
      if (event.message?.includes("Receiving end does not exist")) {
        return null;
      }
      console.log(event);
      return event;
    }
    return null;
  },
  environment: process.env.NODE_ENV,
});

const scope = new Scope();
scope.setClient(client);

client.init(); // initializing has to be done after setting the client on the scope

export { scope as sentry };
