//...
import * as Sentry from "@sentry/react";
import { getSettings } from "~utils";

Sentry.init({
  dsn: "SENTRY_DSN_REMOVED",
  async beforeSend(event) {
    const settings = await getSettings();

    if (settings.sendUsageStatistics) {
      console.log(event);
      if (event.message.includes("Receiving end does not exist")) {
        return null;
      }
      return event;
    }
    return null;
  },
});

export { Sentry as sentry };
