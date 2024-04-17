import { useState } from "react";

import "~styles.css";

function IndexPopup() {
  const [data, setData] = useState("");

  return (
    <div
      className="plasmo-text-blue-800 text-blue-800"
      style={{
        padding: 16,
      }}
    >
      <h2>
        Welcome to your{" "}
        <a href="https://www.plasmo.com" target="_blank">
          Plasmo
        </a>{" "}
        Extensionssscvccccs!
      </h2>
      <input onChange={(e) => setData(e.target.value)} value={data} />
      <a href="https://docs.plasmo.com" target="_blank">
        View Docs
      </a>
    </div>
  );
}

export default IndexPopup;
