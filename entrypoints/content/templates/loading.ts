import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingLoading = async () => {
  try {
    const existingEl = await capturedElementsItem.getValue();
    const el = await waitForElementInsideParent(
      document.body,
      "div[role=progressbar] > div > svg",
      existingEl.loadingElement ? 6000 : 1000 * 60 * 60,
    );
    const clone = el.parentElement?.parentElement?.cloneNode(
      true,
    ) as HTMLDivElement;
    clone.id = "loading-element";
    await setElement({ loadingElement: clone.outerHTML });
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      //console.warn("Failed to save loadingElement element:", e);
    }
  }
};
