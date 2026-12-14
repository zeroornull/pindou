import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./studio.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
    scope: import.meta.env.BASE_URL,
    updateViaCache: "none",
  });
}

createRoot(document.getElementById("root")).render(<App />);
