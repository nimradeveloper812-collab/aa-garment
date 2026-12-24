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
import { api, Input, useAction, read } from "./common";
import { Dashboard, Orders, Order } from "./Orders";
import { Products, ProductForm, Categories } from "./Products";
import { Settings, Inquiries } from "./Settings";
import { StockProvider, StockBell } from "./StockAlerts";
import "./admin.css";
import "./catalogue.css";
import "./stockAlerts.css";
const sectionIcons = ["grid", "bag", "tag", "layers", "chat", "sliders"];
const sections = [
  "Overview",
  "Orders",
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
          const { error } = await api.auth.signInWithPassword({
            email: f.get("email").trim(),
            password: f.get("password"),
          });
          if (error)
            throw Error(
              "Unable to sign in. Check your email, password and internet connection.",
            );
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
      seq = 0;
    async function check() {
      const id = ++seq;
      try {
        const { data, error } = await api.auth.getUser();
        if (!alive || seq !== id) return;
        if (!data.user) {
          set(
            error && error.name !== "AuthSessionMissingError"
              ? "error"
              : "login",
          );
          return;
        }
        const ok = await read(api.rpc("is_admin"));
        if (alive && id === seq) set(ok === true ? "ready" : "denied");
      } catch {
        if (alive && id === seq) set("error");
      }
    }
    const { data } = api.auth.onAuthStateChange((event, session) => {
      if (!session) {
        seq++;
        set("login");
      } else if (event !== "INITIAL_SESSION")
        setTimeout(() => {
          if (alive) check();
        }, 0);
    });
    check();
    window.addEventListener("focus", check);
    return () => {
      alive = false;
      data.subscription.unsubscribe();
      window.removeEventListener("focus", check);
    };
  }, [rev]);
  useEffect(() => {
    showMenu(false);
  }, [loc.key]);
  async function logout() {
    set("checking");
    try {
      const { error } = await api.auth.signOut({ scope: "local" });
      set(error ? "error" : "login");
    } catch {
      set("error");
    }
  }
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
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
