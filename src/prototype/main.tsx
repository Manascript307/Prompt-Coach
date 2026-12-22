import React from "react";
import ReactDOM from "react-dom/client";
import "../index.css";
import "./prototype.css";
import App from "./App";
import { initPrototypeServices } from "./services";

initPrototypeServices();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
