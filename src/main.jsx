import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/vt323/latin-400.css";
import App from "./App.jsx";
import { watchHands } from "./platform/pad";
import "./ui/styles.css";

watchHands();
createRoot(document.getElementById("root")).render(<App />);
