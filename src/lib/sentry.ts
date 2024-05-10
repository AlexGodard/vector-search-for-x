//...
import * as Sentry from "@sentry/react";
import { getSettings } from "~utils";

Sentry.init({
  dsn: "SENTRY_DSN_REMOVED",
  async beforeSend(event) {
    const settings = await getSettings();

    if (settings.sendUsageStatistics) {
      return event;
    }
    return null;
  },
});

export { Sentry as sentry };
