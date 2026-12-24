import { localPreview } from "../lib/catalog";
import { Wordmark } from "../App";
import { Icon } from "../Store";
import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { api, Input, useAction, ownerSession, setOwnerToken } from "./common";
import { Payments } from "./Payments";
import { Dashboard, Orders, Order } from "./Orders";
import { Products, ProductForm, Categories } from "./Products";
import { Settings, Inquiries } from "./Settings";
import { StockProvider, StockBell } from "./StockAlerts";
import "./admin.css";
import "./catalogue.css";
import "./stockAlerts.css";
import "./payments.css";
const sectionIcons = ["grid", "bag", "box", "tag", "layers", "chat", "sliders"];
const sections = [
  "Overview",
  "Orders",
  "Payments",
  "Products",
  "Categories",
  "Inquiries",
  "Settings",
];
function Login({ retry }) {
  const [visible, reveal] = useState(false);
  const { run, busy, message } = useAction();
  return (
    <form
      className="panel login"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => {
          await ownerSession("login", {
            email: f.get("email").trim(),
            password: f.get("password"),
          });
          retry();
        });
      }}
    >
      <small>AA Garments · Admin</small>
      <h1>Store sign in</h1>
      <p>Manage orders, products and customer inquiries.</p>
      <Input
        title="Email"
        type="email"
        autoComplete="username"
        name="email"
        required
      />
      <Input
        title="Password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        name="password"
        required
      />
      <label className="check">
        <input
          type="checkbox"
          checked={visible}
          onChange={(e) => reveal(e.target.checked)}
        />
        Show password
      </label>
      {message}
      <button className="primary" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <Link className="storeReturn" to="/">
        ← Back to store
      </Link>
    </form>
  );
}
export default function Admin() {
  const [menu, showMenu] = useState(false);
  const [status, set] = useState("checking"),
    [rev, bump] = useState(0);
  const loc = useLocation();
  const retry = () => bump((v) => v + 1);
  useEffect(() => {
    if (!api) return;
    let alive = true,
      pending = false;
    async function check() {
      if (pending) return;
      pending = true;
      try {
        await ownerSession("session");
        if (alive) set("ready");
      } catch (error) {
        if (!alive) return;
        setOwnerToken(null);
        set(
          error.status === 401
            ? "login"
            : error.status === 403
              ? "denied"
              : "error",
        );
      } finally {
        pending = false;
      }
    }
    check();
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [rev, loc.pathname]);
  useEffect(() => {
    showMenu(false);
  }, [loc.key]);
  async function logout() {
    set("checking");
    try {
      await ownerSession("logout");
      set("login");
    } catch {
      set("error");
    }
  }
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  if (!localPreview && status === "ready" && loc.pathname === "/admin/login")
    return <Navigate to="/admin" replace />;
  const title =
    sections.find((x) =>
      loc.pathname.startsWith("/admin/" + x.toLowerCase()),
    ) || "Overview";
  return (
    <div className="owner">
      <Helmet>
        <title>{title + " · AA Garments Admin"}</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      {!api && !localPreview ? (
        <div className="panel login">
          Open Start AA Garments.cmd to use the connected admin panel.
        </div>
      ) : !localPreview && status === "checking" ? (
        <p role="status">Checking access…</p>
      ) : !localPreview && status === "login" ? (
        <div className="loginShell">
          <img src="/rose-morning.jpg" alt="" />
          <Login retry={retry} />
        </div>
      ) : !localPreview && status !== "ready" ? (
        <section className="panel login">
          <p role="alert">
            {status === "denied"
              ? "This account does not have admin access."
              : "Unable to verify access. Check your connection."}
          </p>
          <button onClick={retry}>Retry</button>
          <button onClick={logout}>Sign out</button>
        </section>
      ) : (
        <StockProvider>
          <div className="adminBar noPrint">
            <Wordmark to={localPreview ? "/admin/products" : "/admin"} />
            <span className="ownerType">
              {localPreview ? "Practice" : "Admin"}
            </span>
            <div className="adminActions">
              <StockBell />
              <Link to="/">
                <Icon name="diagonal" /> View store
              </Link>
              {!localPreview && (
                <button className="signOut" onClick={logout}>
                  Sign out
                </button>
              )}
            </div>
          </div>
          <div className="workspace">
            <button
              type="button"
              aria-expanded={menu}
              aria-controls="ownerMenu"
              className="menuToggle noPrint"
              onClick={() => showMenu(!menu)}
            >
              <Icon name={menu ? "close" : "menu"} />{" "}
              {menu
                ? "Close menu"
                : localPreview && title === "Overview"
                  ? "Products"
                  : title}{" "}
              <Icon name="down" />
            </button>
            <aside
              id="ownerMenu"
              className={"adminMenu noPrint" + (menu ? " opened" : "")}
              aria-label="Store management"
            >
              <strong>Store manager</strong>
              {sections.map(
                (x, i) =>
                  (!localPreview || ["Products", "Categories"].includes(x)) && (
                    <NavLink
                      end={!i}
                      key={x}
                      onClick={() => showMenu(false)}
                      to={i ? "/admin/" + x.toLowerCase() : "/admin"}
                    >
                      <Icon name={sectionIcons[i]} /> {x}
                    </NavLink>
                  ),
              )}
            </aside>
            <main className="work" key={loc.pathname}>
              {localPreview && (
                <div className="practiceNote">
                  Practice mode · Changes stay in this browser.
                </div>
              )}
              <Routes>
                {!localPreview && (
                  <>
                    <Route index element={<Dashboard />} />
                    <Route path="payments" element={<Payments />} />
                    <Route path="orders" element={<Orders />} />
                    <Route path="orders/:id" element={<Order />} />
                    <Route path="orders/:id/print" element={<Order print />} />
                    <Route path="inquiries" element={<Inquiries />} />
                    <Route path="settings" element={<Settings />} />
                  </>
                )}
                <Route path="products" element={<Products />} />
                <Route path="products/:id" element={<ProductForm />} />
                <Route path="categories" element={<Categories />} />
                <Route
                  path="*"
                  element={
                    localPreview ? (
                      <Navigate to="/admin/products" replace />
                    ) : (
                      <Link to="/admin">Return to overview</Link>
                    )
                  }
                />
              </Routes>
            </main>
          </div>
        </StockProvider>
      )}
    </div>
  );
}
