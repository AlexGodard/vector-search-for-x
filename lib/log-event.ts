/**
 * Sends an event to Axiom (https://axiom.co). Without VITE_AXIOM_DATASET and
 * VITE_AXIOM_TOKEN in `.env`, nothing leaves the browser.
 *
 * The token ends up in the built extension, where anyone can read it: use one
 * that can only ingest into this one dataset.
 */
export function logEvent(data: Record<string, unknown>) {
  if (import.meta.env.MODE === "development") {
    console.log("Event", data);
    return;
  }

  const dataset = import.meta.env.VITE_AXIOM_DATASET;
  const token = import.meta.env.VITE_AXIOM_TOKEN;
  if (!dataset || !token) return;

  fetch(`https://api.axiom.co/v1/datasets/${dataset}/ingest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify([{ ...data, app: "vector-search-for-x" }]),
  }).catch((error) => console.warn("Could not log the event", error));
}
