import { localStorage, storage } from "~storage";

const htmlElement = document.documentElement;

const observer = new MutationObserver(async () => {
  const capturedColor = document.documentElement.style.colorScheme;
  console.log("Captured color scheme:", capturedColor);
  const colorScheme = await storage.get("vite-ui-theme");
  if (colorScheme !== capturedColor && capturedColor) {
    await storage.set("vite-ui-theme", capturedColor);
  }
});

// Start observing
observer.observe(htmlElement, { attributes: true, attributeFilter: ["style"] });

const bodyElement = document.body;

const bodyObserver = new MutationObserver(async () => {
  const capturedBackgroundColor = document.body.style.backgroundColor;
  console.log("Captured background color:", capturedBackgroundColor);
  const backgroundColor = await storage.get("vite-ui-background-color");
  if (backgroundColor !== capturedBackgroundColor && capturedBackgroundColor) {
    await localStorage.removeAll();
    await storage.set("vite-ui-background-color", capturedBackgroundColor);
  }
});

// Start observing
bodyObserver.observe(bodyElement, {
  attributes: true,
  attributeFilter: ["style"],
});
