import React from "react";
import cssText from "data-text:~styles.css";
import ReactDOM from "react-dom";

export const getStyle = () => {
  const style = document.createElement("style");
  style.textContent = cssText;
  return style;
};

export const App = () => (
  <div className="plasmo-text-blue-800 text-blue-800">Hello World!</div>
);
