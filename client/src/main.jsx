import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import App from "./App.jsx";
import { idioma } from "./textos/index.js";

// Spec 42: el lang del documento sigue al idioma de la pantalla.
document.documentElement.lang = idioma;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
