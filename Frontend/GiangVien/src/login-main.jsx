
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../shared/dlu-theme.css";
import DluUnifiedLogin from "../../shared/components/DluUnifiedLogin.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode><DluUnifiedLogin /></StrictMode>,
);
