import { useEffect, useState } from "react";

function useIsTopTap() {
  const [isTopTap, setIsTopTap] = useState(false);
  useEffect(() => {
    // Select the container based on data-testid
    const container = document.querySelector(
      'div[data-testid="ScrollSnap-List"]',
    );

    if (!container) {
      console.error("Container not found");
      return;
    }

    // Select the first 'a' tag within the container
    const firstATag = container.querySelector("a");

    if (!firstATag) {
      console.error("First a tag not found");
      return;
    }

    // Callback function to execute when mutations are observed
    const handleMutation = (mutations) => {
      mutations.forEach((mutation) => {
        if (
          mutation.type === "attributes" &&
          mutation.attributeName === "aria-selected"
        ) {
          setIsTopTap(firstATag.getAttribute("aria-selected") === "true");
        }
      });
    };

    setIsTopTap(firstATag.getAttribute("aria-selected") === "true");

    // Create an observer instance linked to the callback function
    const observer = new MutationObserver(handleMutation);

    // Start observing the first 'a' tag for attribute changes
    observer.observe(firstATag, {
      attributes: true, //configure it to listen to attribute changes
    });

    // Clean up the observer on component unmount
    return () => {
      observer.disconnect();
    };
  }, []); // Empty dependency array ensures this effect runs only once after the initial render

  return isTopTap;
}

export default useIsTopTap;
