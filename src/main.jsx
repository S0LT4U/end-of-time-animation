import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { initClock } from "./clock.js";
import { initHud } from "./hud.js";

initClock();
initHud(document.getElementById("hud"));
createRoot(document.getElementById("root")).render(<App />);
