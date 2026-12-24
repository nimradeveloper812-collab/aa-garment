import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  HashRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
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
            caseSensitive
            path="/admin/*"
            element={
              <React.Suspense fallback={<p>Loading admin…</p>}>
                <Admin />
              </React.Suspense>
            }
          />
          <Route
            path="*"
            element={
              <>
                <App />
                <WhatsAppLink />
              </>
            }
          />
        </Routes>
      </Router>
    </HelmetProvider>
  </React.StrictMode>,
);

function WhatsAppLink() {
  const { pathname, search } = useLocation();
  const link = React.useRef(null);
  React.useEffect(() => {
    const button = link.current;
    // Check the resting position after scrolling, not on every animation frame.
    function placeButton() {
      const { left, height } = button.getBoundingClientRect();
      const bottom =
        window.innerHeight - parseFloat(getComputedStyle(button).bottom);
      const controls = document.querySelectorAll(
        "main button, main .btn, main input, main select, main textarea, main summary, .styleName, .reelInfo a, .heroLinks a, .lookLink, .pairings .allLink, .bagTotals .row, .summary .row",
      );
      // Cards and rails can be visually reordered. Check the lower controls first.
      const nearby = Array.from(controls, (el) => el.getBoundingClientRect())
        .filter(
          (r) =>
            r.right > left &&
            r.left < window.innerWidth &&
            r.height > 0 &&
            r.height < 100 &&
            r.top < bottom + 4 &&
            bottom - r.top < Math.min(205, bottom / 2),
        )
        .sort((a, b) => b.top - a.top);
      let edge = bottom;
      for (const rect of nearby) {
        if (rect.top < edge + 4 && rect.bottom > edge - height - 4) {
          edge = rect.top - 10;
        }
      }
      button.style.setProperty("--chat-lift", edge - bottom + "px");
    }
    let timer;
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(placeButton, 90);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(document.getElementById("root"));
    placeButton();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname, search]);
  return (
    <a
      ref={link}
      className="wa"
      href="https://wa.me/923059470906"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with AA Garments on WhatsApp"
      title="Chat on WhatsApp"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="32"
        height="32"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M12 1a11 11 0 1 1-5.38 20.59L.8 23.2l1.58-5.77A11 11 0 0 1 12 1Zm0 1.9a9.1 9.1 0 0 0-7.79 13.8l.22.35-.94 3.43 3.5-.94.34.2A9.1 9.1 0 1 0 12 2.9Z"
        />
        <path d="M8.1 6.7c.24-.1.53-.1.87-.08.29 0 .44.13.58.46l1 2.36c.1.24.06.46-.09.67l-.83 1.06c-.15.18-.15.36-.04.55a7.7 7.7 0 0 0 3.96 3.39c.21.09.41.06.57-.13l1.13-1.4c.16-.21.37-.24.63-.12l2.43 1.15c.27.13.36.24.34.55-.06 1.32-.7 2.1-1.95 2.54-.73.26-1.56.21-2.7-.16-2.8-.93-4.99-2.8-6.66-5.16-.97-1.37-1.26-2.42-1.12-3.48.12-.93.87-1.94 1.88-2.2Z" />
      </svg>
    </a>
  );
}
