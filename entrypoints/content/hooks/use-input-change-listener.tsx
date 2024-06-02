import { useEffect } from "react";
import invariant from "tiny-invariant";

export const useInputChangeListener = (
  querySelector: string,
  callback: (value: string) => void,
  eventName = "input",
) => {
  useEffect(() => {
    const intervalId = setInterval(() => {
      const inputElement = document.querySelector(querySelector);
      const handleInputChange = (event: Event) => {
        const target = event.target as HTMLInputElement;
        callback(target.value);
        // Additional actions based on input
      };

      invariant(inputElement, "Input element not found");

      (inputElement as HTMLInputElement).addEventListener(
        eventName,
        handleInputChange,
      );
      clearInterval(intervalId);

      return () => {
        (inputElement as HTMLInputElement).removeEventListener(
          eventName,
          handleInputChange,
        );
      };
    }, 100);

    return () => clearInterval(intervalId);
  }, [querySelector, callback, eventName]);
};
