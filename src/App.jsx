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
  matchesCategory,
  Home,
  Saved,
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
function BrowsePanel({ mode, close, categories, products, helpLinks }) {
  const dialog = useRef(null);
  const [term, setTerm] = useState("");
  const navigate = useNavigate();
  const searching = mode === "search";
  const query = term.trim().toLowerCase();
  const matches = categories.filter((c) => matchesCategory(c, query));
  const styles = query
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            matches.some((c) => c.id === p.category_id),
        )
        .slice(0, 4)
    : [];
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector("input")?.focus();
    return () => node.close();
  }, []);
  return (
    <dialog
      className={"browse " + mode + "Panel"}
      ref={dialog}
      onCancel={close}
      aria-label={searching ? "Search shop" : "Navigation"}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="panelBody">
        <div className="row">
          <h2>{searching ? "Search" : "Menu"}</h2>
          <button aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        {searching && (
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(
                query ? "/shop?q=" + encodeURIComponent(query) : "/shop",
              );
            }}
          >
            <input
              type="search"
              name="term"
              placeholder="Search styles or collections"
              aria-label="Search products"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <button className="btn" aria-label="Show results">
              <Icon name="arrow" />
            </button>
          </form>
        )}
        {styles.length > 0 && (
          <>
            <span className="label">Styles</span>
            {styles.map((p) => (
              <Link key={p.id} to={"/product/" + encodeURIComponent(p.slug)}>
                {p.name}
                <Icon name="arrow" />
              </Link>
            ))}
          </>
        )}
        {matches.length > 0 && <span className="label">Collections</span>}
        {matches.slice(0, searching && !query ? 5 : undefined).map((c) => (
          <Link key={c.id} to={shop(c)}>
            {c.name}
            <Icon name="arrow" />
          </Link>
        ))}
        {!styles.length && !matches.length && (
          <p role="status">No matches. Try “pyjamas” or “bridal”.</p>
        )}
        <Link to="/shop">
          Shop all <Icon name="arrow" />
        </Link>
        {!searching && helpLinks}
      </div>
    </dialog>
  );
}
export default function App() {
  const [cart, setCart] = useState(load),
    [data, D] = useState(null),
    [failed, F] = useState(false),
    [busy, B] = useState(true),
    [panel, P] = useState(""),
    [notice, H] = useState("");
  const [saved, setSaved] = useState(() => {
    try {
      const list = JSON.parse(localStorage.getItem(key + "-saved"));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  });
  function toggle(id) {
    const list = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    setSaved(list);
    try {
      localStorage.setItem(key + "-saved", JSON.stringify(list));
    } catch {
      H("Saved items will only last until you reload.");
    }
  }
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") P("");
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const loc = useLocation(),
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
  if (!data)
    return (
      <main role="status" className="brand grid place-items-center w-full">
        <span>AA Garments</span>
      </main>
    );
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
      <Link to="/shop">Shop all</Link>
      {["pjs", "lingerie", "bridal-sets", "winter-nightwear"].map((slug) => {
        const c = categories.find((item) => item.slug === slug);
        return (
          c && (
            <Link key={slug} to={shop(c)}>
              {slug === "pjs" ? "Pyjamas" : c.name}
            </Link>
          )
        );
      })}
      <Link to="/track">Track order</Link>
    </>
  );
  return (
    <Context.Provider
      value={{ ...data, cart, save, refresh, busy, saved, toggle }}
    >
      <div className="strip">
        <Icon name="stars" /> Women’s sleepwear &amp; intimates · Pakistan{" "}
        <Icon name="stars" />
      </div>
      <header className="row">
        <button
          className="hamb"
          aria-label="Menu"
          aria-expanded={panel === "menu"}
          onClick={() => P(panel === "menu" ? "" : "menu")}
        >
          <Icon name="menu" />
        </button>
        <Link className="brand" to="/">
          <Icon name="moon" />
          AA Garments
        </Link>
        <nav>{navLinks}</nav>
        <div className="flex">
          <button
            aria-label="Search"
            aria-expanded={panel === "search"}
            onClick={() => P(panel === "search" ? "" : "search")}
          >
            <Icon name="search" />
          </button>
          <Link className="bag" to="/saved" aria-label="Wishlist">
            <Icon name="heart" />
            {saved.length > 0 && <b>{saved.length}</b>}
          </Link>
          <Link className="bag" to="/cart" aria-label="Cart">
            <Icon name="bag" />
            {cart.length > 0 && <b>{cart.reduce((s, x) => s + x.qty, 0)}</b>}
          </Link>
        </div>
      </header>
      {panel && (
        <BrowsePanel
          mode={panel}
          close={() => P("")}
          categories={categories}
          products={products}
          helpLinks={helpLinks}
        />
      )}
      {notice && (
        <div role="status" className="center bg-rose-50">
          {notice} <button onClick={() => H("")}>Dismiss</button>
        </div>
      )}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/saved" element={<Saved />} />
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
        <div className="footgrid">
          <div>
            <Link className="brand" to="/">
              <Icon name="moon" />
              AA Garments
            </Link>
            <p>
              Women’s sleepwear, bridal sets and everyday essentials in
              Pakistan.
            </p>
          </div>
          <div>
            <strong>Collections</strong>
            {categories.slice(0, 4).map((c) => (
              <Link key={c.id} to={shop(c)}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <strong>Customer care</strong>
            {helpLinks}
          </div>
          <div>
            <strong>My shopping</strong>
            <Link to="/saved">Wishlist</Link>
            <Link to="/cart">Shopping bag</Link>
            {Object.entries({
              Instagram: s.instagram_url,
              TikTok: s.tiktok_url,
              Email: s.email ? "mailto:" + s.email : "",
              WhatsApp: wa,
            }).map(([name, url]) =>
              /^(https?:\/\/|mailto:)/i.test(url) ? (
                <a className="underline" key={name} href={url}>
                  {name}
                </a>
              ) : null,
            )}
          </div>
        </div>
        <div className="row legal">
          © {new Date().getFullYear()} AA Garments <span>Pakistan · PKR</span>
        </div>
        {demo && <p>Demo collection · No real orders</p>}
      </footer>
      {wa && (
        <a className="wa" href={wa} aria-label="WhatsApp">
          <Icon name="chat" />
        </a>
      )}
    </Context.Provider>
  );
}
