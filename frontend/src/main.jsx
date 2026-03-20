import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#141820",
            color: "#E8EDF5",
            border: "1px solid #1E2433",
            fontFamily: "'DM Sans', sans-serif",
            fontSize: "14px",
          },
          success: { iconTheme: { primary: "#00F5A0", secondary: "#080A0F" } },
          error:   { iconTheme: { primary: "#FF4757", secondary: "#080A0F" } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
