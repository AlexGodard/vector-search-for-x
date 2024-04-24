import { useEffect, useState, useSyncExternalStore } from "react";

// Function to create a URL change listener
const createUrlChangeListener = () => {
  let listeners = new Set();

  const notifyListeners = () => {
    console.log("okaay lol");
    const url =
      window.location.pathname + window.location.search + window.location.hash;
    listeners.forEach((listener) => listener(url));
  };

  window.addEventListener("popstate", notifyListeners);
  window.addEventListener("hashchange", notifyListeners);
  window.addEventListener("pushstate", notifyListeners);
  window.addEventListener("replacestate", notifyListeners);

  const subscribe = (listener) => {
    listeners.add(listener);
    // Call the listener immediately with the current URL
    listener(
      window.location.pathname + window.location.search + window.location.hash,
    );

    return () => {
      listeners.delete(listener);
    };
  };

  return subscribe;
};

// Create the subscriber once to avoid recreating it on every render
const subscribeToUrlChange = createUrlChangeListener();

// Custom hook for using the current URL
function useUrl() {
  const url = useSyncExternalStore(
    subscribeToUrlChange,
    () =>
      window.location.pathname + window.location.search + window.location.hash,
  );

  return url;
}

export default useUrl;
