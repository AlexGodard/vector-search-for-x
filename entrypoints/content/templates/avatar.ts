import invariant from "tiny-invariant";

import { waitForElementInsideParent } from "../../../utils";
import { capturedElementsItem, setElement } from "../../../utils/storage";

export const startCapturingAvatar = async () => {
  try {
    const existingEl = await capturedElementsItem.getValue();
    const el = await waitForElementInsideParent(
      document.body,
      'div[data-testid="Tweet-User-Avatar"]',
      existingEl.avatarElement ? 6000 : 1000 * 60 * 60,
      (element) => {
        const parent = element.closest('article[data-testid="tweet"]');
        invariant(parent, "Parent not found");
        return !parent.querySelector(
          'svg[data-testid="icon-verified"] path[fill="#d18800"]',
        );
      },
    );

    invariant(el, "Element not found");
    await waitForElementInsideParent(el, "img");
    const clone = el.cloneNode(true) as HTMLDivElement;
    await setElement({ avatarElement: clone.outerHTML });
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      //console.warn("Failed to save avatarElement element:", e);
    }
  }
};
