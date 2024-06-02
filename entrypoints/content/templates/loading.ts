import { waitForElementInsideParent } from "../../../utils";
import { setElement } from "../../../utils/storage";

export const startCapturingLoading = async () => {
  const el = await waitForElementInsideParent(
    document.body,
    "div[role=progressbar] > div > svg",
  );
  const clone = el.parentElement?.parentElement?.cloneNode(
    true,
  ) as HTMLDivElement;
  clone.id = "loading-element";
  await setElement({ loadingElement: clone.outerHTML });
};
