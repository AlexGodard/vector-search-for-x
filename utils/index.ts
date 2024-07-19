export const waitForElementInsideParent = (
  parentElement: Element,
  selector: string,
  timeout = 1200,
): Promise<Element> => {
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver((mutations, obs) => {
      const foundElement = parentElement.querySelector(selector);
      if (foundElement) {
        resolve(foundElement);
        obs.disconnect();
      }
    });

    observer.observe(parentElement, {
      childList: true,
      subtree: true,
    });

    // Immediately check for an existing element that meets the criteria
    const existingElement = parentElement.querySelector(selector);
    if (existingElement) {
      resolve(existingElement);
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
    const kValue = num / 1000;
    return kValue >= 10
      ? Math.round(kValue).toString() + "K"
      : kValue.toFixed(1).replace(/\.0$/, "") + "K";
  } else if (num >= 1000000) {
    const mValue = num / 1000000;
    return mValue >= 10
      ? Math.round(mValue).toString() + "M"
      : mValue.toFixed(1).replace(/\.0$/, "") + "M";
  } else {
    return num.toString();
  }
};
