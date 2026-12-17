import { useState, useEffect, useRef } from "react";
import { Checkout, Success, Track, Inquiry, Info } from "./Customer";
import {
  Link,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { catalog, price, demo, whatsapp } from "./lib/catalog";
import {
  Context,
  Home,
  Shop,
  Cart,
  Product,
  Missing,
  Icon,
  shop,
} from "./Store";
const key = demo ? "aa-demo" : "aa-cart";
function load() {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]").filter(
      (x) =>
        x?.product_id != null &&
        typeof x.size === "string" &&
        Number.isInteger(x.qty) &&
        x.qty > 0 &&
        x.qty <= 99,
    );
  } catch {
    return [];
  }
}
export default function App() {
  const [cart, setCart] = useState(load),
    [data, D] = useState(null),
    [failed, F] = useState(false),
    [busy, B] = useState(true),
    [panel, P] = useState(""),
    [notice, H] = useState("");
  const loc = useLocation(),
    nav = useNavigate(),
    seq = useRef(0),
    loaded = useRef(false);
  async function refresh() {
    const id = ++seq.current;
    B(true);
    try {
      const next = await catalog();
      if (seq.current === id) {
        loaded.current = true;
        D(next);
        F(false);
      }
    } catch {
      if (seq.current === id) {
        if (loaded.current)
          H("Could not refresh prices. Check your connection.");
        else F(true);
      }
    } finally {
      if (seq.current === id) B(false);
    }
  }
  function save(rows) {
    setCart(rows);
    try {
      localStorage.setItem(key, JSON.stringify(rows));
    } catch {
      H("Storage is blocked. Cart changes will only last until you reload.");
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    P("");
    window.scrollTo(0, 0);
    if (["/cart", "/checkout"].includes(loc.pathname) && data) refresh();
  }, [loc.key]);
  useEffect(() => {
    if (!data) return;
    try {
      const snapshot = key + "-prices",
        old = JSON.parse(sessionStorage.getItem(snapshot) || "{}"),
        prices = {};
      for (const x of cart) {
        const p = data.products.find((p) => p.id === x.product_id);
        if (!p || !p.in_stock || !p.sizes?.includes(x.size)) {
          H("An item in your cart is unavailable. Please review your cart.");
          continue;
        }
        prices[p.id] = price(p);
        if (old[p.id] != null && old[p.id] !== price(p))
          H(p.name + " has a new price. Please review your cart.");
      }
      sessionStorage.setItem(snapshot, JSON.stringify(prices));
    } catch {}
  }, [data, cart]);
  if (failed)
    return (
      <main className="wrap">
        We could not load the shop. Check your connection.{" "}
        <button className="underline" disabled={busy} onClick={refresh}>
          Try again
        </button>
      </main>
    );
  if (!data) return <main className="wrap">Loading AA Garments…</main>;
  const { settings: s, categories, products } = data;
  const product = products.find(
    (p) => "/product/" + encodeURIComponent(p.slug) === loc.pathname,
  );
  const wa = whatsapp(s, product);
  const helpLinks = (
    <div className="footlinks">
      <Link to="/about">About us</Link>
      <Link to="/contact">Contact</Link>
      <Link to="/inquiry">Inquiry</Link>
      <Link to="/track">Track order</Link>
    </div>
  );
  const navLinks = (
    <>
      <Link to="/shop">Shop all ♡</Link>
      {categories.slice(0, 3).map((c) => (
        <Link key={c.id} to={shop(c)}>
          {c.name}{" "}
          <span aria-hidden="true">
            {{ pjs: "🌙", lingerie: "🎀", "winter-nightwear": "❄️" }[c.slug] ||
              "✧"}
          </span>
        </Link>
      ))}
    </>
  );
  return (
    <Context.Provider value={{ ...data, cart, save, refresh, busy }}>
      <div className="strip">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} aria-hidden={i !== 0}>
            ♡ &nbsp; Cash on delivery across Pakistan &emsp; ✧ &nbsp; Explore
            new arrivals &emsp; ♡ &nbsp; Sleepwear &amp; everyday essentials
          </span>
        ))}
      </div>
      <header className="row">
        <button
          className="hamb"
          aria-label="Menu"
          onClick={() => P(panel === "menu" ? "" : "menu")}
        >
          <Icon name="menu" />
        </button>
        <Link className="brand" to="/">
          AA Garments
          <svg
            viewBox="0 0 150 21"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path opacity=".5" d="M0 7H54 M96 7H150" />
            <path
              strokeWidth="1.7"
              d="M75 7C56 -9 56 16 75 7C94 -9 94 16 75 7M75 7Q73 13 66 19M75 7Q78 14 84 19"
            />
          </svg>
        </Link>
        <nav>
          {navLinks}
          <Link to="/track">Track order</Link>
        </nav>
        <div className="flex">
          <button
            aria-label="Search"
            onClick={() => P(panel === "search" ? "" : "search")}
          >
            <Icon name="search" />
          </button>
          <Link className="bag" to="/cart" aria-label="Cart">
            <Icon name="bag" />
            <b>{cart.reduce((s, x) => s + x.qty, 0)}</b>
          </Link>
        </div>
      </header>
      {panel === "menu" && (
        <div className="menu" onClick={() => P("")}>
          {navLinks}
          {helpLinks}
          {categories.slice(3).map((c) => (
            <Link key={c.id} to={shop(c)}>
              {c.name}
            </Link>
          ))}
        </div>
      )}
      {panel === "search" && (
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            nav(
              "/shop?q=" +
                encodeURIComponent(e.target.elements.term.value.trim()),
            );
          }}
        >
          <input
            autoFocus
            name="term"
            placeholder="Search products"
            aria-label="Search products"
          />
          <button className="btn">Search</button>
        </form>
      )}
      {notice && (
        <div role="status" className="center bg-rose-50">
          {notice} <button onClick={() => H("")}>Dismiss</button>
        </div>
      )}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route
            path="/product/:slug"
            element={<Product key={loc.pathname} />}
          />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-success" element={<Success />} />
          <Route path="/track" element={<Track />} />
          <Route path="/inquiry" element={<Inquiry />} />
          <Route path="/contact" element={<Info />} />
          <Route path="/about" element={<Info about />} />
          <Route path="*" element={<Missing />} />
        </Routes>
      </main>
      <footer>
        {helpLinks}
        <div className="flex justify-center gap-6 flex-wrap">
          <span>Cash on delivery</span>
          <span>Easy support</span>
        </div>
        <Link className="brand block my-6" to="/">
          AA Garments
        </Link>
        {Object.entries({
          Instagram: s.instagram_url,
          TikTok: s.tiktok_url,
          Email: s.email ? "mailto:" + s.email : "",
          WhatsApp: wa,
        }).map(([name, url]) =>
          /^(https?:\/\/|mailto:)/i.test(url) ? (
            <a className="mx-3 underline" key={name} href={url}>
              {name}
            </a>
          ) : null,
        )}
        {demo && <p>Demo collection · No real orders</p>}
      </footer>
      {wa ? (
        <a className="wa" href={wa} aria-label="WhatsApp">
          <Icon name="chat" />
        </a>
      ) : (
        <>
          {panel === "support" && (
            <aside className="support" role="status">
              <strong>WhatsApp support</strong>
              <p>
                WhatsApp is for questions only. Orders are placed on this
                website.
              </p>
              <p>
                Chat is unavailable until the shop adds its WhatsApp number.
              </p>
              <button className="underline" onClick={() => P("")}>
                Close
              </button>
            </aside>
          )}
          <button
            className="wa"
            aria-label="WhatsApp"
            aria-expanded={panel === "support"}
            onClick={() => P(panel === "support" ? "" : "support")}
          >
            <Icon name="chat" />
          </button>
        </>
      )}
    </Context.Provider>
  );
}
