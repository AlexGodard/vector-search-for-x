export const waitForElementInsideParent = (
  parentElement: Element,
  selector: string,
  timeout = 300000,
  // Added a filter callback with a default that always returns true, making it optional
  filterCallback = (element: Element) => true,
): Promise<Element> => {
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver((mutations, obs) => {
      const foundElements = parentElement.querySelectorAll(selector);
      for (const element of foundElements) {
        if (filterCallback(element)) {
          resolve(element);
          obs.disconnect();
          return;
        }
      }
    });

    observer.observe(parentElement, {
      childList: true,
      subtree: true,
    });

    // Immediately check for an existing element that meets the criteria
    const existingElements = parentElement.querySelectorAll(selector);
    for (const element of existingElements) {
      if (filterCallback(element)) {
        resolve(element);
        return;
      }
    }

    // Optional: Add a timeout to reject if a suitable element doesn't appear within a certain timeframe
    setTimeout(() => {
      observer.disconnect();
      reject(
        new Error(
          "Suitable element did not appear within expected time: " +
            selector +
            " in " +
            parentElement.outerHTML,
        ),
      );
    }, timeout);
  });
};

export function convertKStringToNumber(str: string) {
  // Check if the string ends with 'K'
  if (str.toUpperCase().endsWith("K")) {
    // Remove the 'K' and convert the remaining string to a number
    const numberWithoutK = parseFloat(str.slice(0, -1));
    // Multiply by 1000 to convert from 'K' to the full number
    return numberWithoutK * 1000;
  }
  // If the string does not end with 'K', just convert it to a number
  return parseFloat(str);
}

export function throttle<T extends (...args: unknown[]) => void>(
  func: T,
  limit: number,
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  return function (this: unknown, ...args: Parameters<T>): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

export function formatCompactTimeAgo(date: Date) {
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const isThisYear = now.getFullYear() === date.getFullYear();

  if (seconds < 60) {
    return `${seconds}s`;
  } else if (minutes < 60) {
    return `${minutes}m`;
  } else if (hours < 24) {
    return `${hours}h`;
  } else if (isThisYear) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } else {
    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }
}

export function setDeepestFirstBranchLeafText(
  rootElement: HTMLElement,
  text: string,
) {
  let currentElement = rootElement;

  // Find the deepest leaf of the first branch
  while (currentElement.children.length > 0) {
    currentElement = currentElement.children[0] as HTMLElement; // Always select the first child
  }

  // Set the text content of the deepest leaf
  currentElement.textContent = text;
}

export function setDeepestLastBranchLeafText(
  rootElement: Element,
  text: string,
) {
  try {
    let currentElement = rootElement;

    // Find the deepest leaf of the last branch
    while (currentElement.children.length > 0) {
      currentElement = currentElement.children[
        currentElement.children.length - 1
      ] as HTMLElement; // Always select the last child
    }

    // Set the text content of the deepest leaf
    currentElement.textContent = text;
  } catch (e) {
    console.error("Error setting deepest last branch leaf text:", rootElement);
    throw e;
  }
}

export const compactNumber = (num: number) => {
  if (num >= 1000 && num < 1000000) {
    return (num / 1000).toFixed(1) + "K";
  } else if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  } else {
    return num.toString();
  }
};
