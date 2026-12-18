import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import App from "./App";
import "./styles.css";
import "./storefront.css";

const Router = location.protocol === "file:" ? HashRouter : BrowserRouter;
const Admin = React.lazy(() => import("./admin/Admin"));
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HelmetProvider>
      <Router>
        <Routes>
          <Route
            path="/admin/*"
            element={
              <React.Suspense fallback={<p>Loading admin…</p>}>
                <Admin />
              </React.Suspense>
            }
          />
          <Route path="*" element={<App />} />
        </Routes>
      </Router>
    </HelmetProvider>
  </React.StrictMode>,
);
