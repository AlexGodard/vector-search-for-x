import { getStyle } from "~contents";
import { createRoot } from "react-dom/client";

/**
 * This is a custom implementation for `getRootContainer` that will automatically
 * monitor and re-add the component when the root element is removed/added
 * @param Component The React component to render
 */
export const coreGetRootContainer = (Component: React.FC) =>
  new Promise<HTMLElement>((resolve) => {
    const checkInterval = setInterval(() => {
      const rootContainerParent = document.querySelector(
        `div[data-testid='primaryColumn'] > div`,
      ) as HTMLElement;
      if (
        rootContainerParent &&
        window.location.pathname === "/search" &&
        (!window.location.search.includes("&f=") ||
          window.location.search.includes("&f=top"))
      ) {
        clearInterval(checkInterval);
        observeDOM(Component);
        resolve(rootContainerParent);
      }
    }, 137);
  });

/**
 * This is the main helper function to monitor the root element and re-render
 * @param Component The React component to render
 */
export const observeDOM = (Component: React.FC) => {
  let first = true;
  let observer = new MutationObserver((mutations) => {
    // Don't render on first observation to prevent duplicate
    if (first) {
      first = false;
      return;
    }

    // Disconnect observer to prevent loop during component rendering
    observer.disconnect();

    // Get component and parent
    const myComp = document.getElementById("#app");
    const rootContainerParent = document.querySelector(
      `div[data-testid='primaryColumn'] > div`,
    ) as HTMLElement;

    // Only render if the component doesn't exist, but the parent does
    if (
      !myComp &&
      rootContainerParent &&
      window.location.pathname === "/search" &&
      (!window.location.search.includes("&f=") ||
        window.location.search.includes("&f=top"))
    ) {
      console.log("Should have rendered component here...");
      renderComponent(rootContainerParent, Component);
    }

    // Reconnect observer after update
    observer.observe(document.body, { childList: true, subtree: true });
  });

  observer.observe(document.body, { childList: true, subtree: true });
};

/**
 * Renders a component at the root element
 * @param rootContainerParent The container to hold the React component
 * @param Component The React component to render
 */
export const renderComponent = (
  rootContainerParent: HTMLElement,
  Component: React.FC,
) => {
  const rootContainer = document.createElement("div");
  rootContainer.id = "#app";
  rootContainer.style.width = "100%";
  const allNodes = rootContainerParent.childNodes;
  const children = [
    allNodes[0],
    allNodes[1],
    rootContainer,
    allNodes[2],
  ].filter(Boolean);
  rootContainerParent.replaceChildren(...children);
  rootContainer.appendChild(getStyle()); // Assuming getStyle() returns the necessary style elements

  console.log(rootContainer, getStyle());

  // Create a React root with the new div and render the component into it
  const root = createRoot(rootContainer);
  root.render(<Component />);
};
