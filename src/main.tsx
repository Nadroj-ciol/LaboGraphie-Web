import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./i18n/config";
import "./index.css";

// Recharge automatiquement une fois si un chunk lazy-loadé devient obsolète après un nouveau déploiement Vercel
window.addEventListener("vite:preloadError", () => {
  const key = "labographie-chunk-reloaded";
  if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(<App />);
