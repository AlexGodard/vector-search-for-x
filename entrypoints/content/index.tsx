import ReactDOM from "react-dom/client";
import type { ContentScriptContext } from "wxt/client";
import { createIntegratedUi } from "wxt/client";
import { defineContentScript } from "wxt/sandbox";

import "../../assets/content.css";

import App from "./App";

function watchDomChanges(
  ctx: ContentScriptContext,
  selector: string,
  callbacks: {
    onAdd: (el: Element) => void;
    onRemove: () => void;
  },
) {
  const addMountListener = () => {
    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el && window.location.pathname.includes("/search")) {
        observer.disconnect();
        unwatchCtx();
        callbacks.onAdd(el);
        addRemoveListener();
      }
    });
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const unwatchCtx = ctx.onInvalidated(observer.disconnect);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  };
  const addRemoveListener = () => {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const removedNode of mutation.removedNodes) {
          if (removedNode instanceof Element) {
            const myApp = removedNode.querySelector("div[data-wxt-integrated]");
            if (myApp) {
              observer.disconnect();
              unwatchCtx();
              callbacks.onRemove();
              addMountListener();
              break;
            }
          }
        }
      }
    });
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const unwatchCtx = ctx.onInvalidated(observer.disconnect);
    observer.observe(document.body, { childList: true, subtree: true });
  };

  const initialEl = document.querySelector(selector);
  if (initialEl && window.location.pathname.includes("/search")) {
    callbacks.onAdd(initialEl);
    addRemoveListener();
  } else {
    addMountListener();
  }
}

let anchor: Element;

export default defineContentScript({
  matches: ["https://twitter.com/*", "https://x.com/*"],
  cssInjectionMode: "manifest",

  main(ctx) {
    const ui = createIntegratedUi(ctx, {
      position: "inline",
      anchor: () => anchor,
      append: (anchor, root) => anchor.insertAdjacentElement("afterend", root),
      onMount: (container) => {
        const root = ReactDOM.createRoot(container);
        root.render(<App />);
        return root;
      },
      onRemove: (root) => {
        // Unmount the root when the UI is removed
        root?.unmount();
      },
    });

    watchDomChanges(
      ctx,
      "div[data-testid='primaryColumn'] > div > div:nth-child(2)",
      {
        onAdd: (newAnchor: Element) => {
          console.log("onAdd");
          anchor = newAnchor;
          ui.mount();
        },
        onRemove: () => {
          console.log("onRemove");
          ui.remove();
        },
      },
    );
  },
});
