import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  Link,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { catalog, storefront, price, whatsapp, money } from "./lib/catalog";
import {
  Context,
  CategoryPhoto,
  Photo,
  matchesCategory,
  findSelection,
  withColour,
  Home,
  Saved,
  Shop,
  Cart,
  Product,
  Missing,
  Icon,
  shop,
} from "./Store";
function load(key) {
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
        .map((p) => ({ p, selection: findSelection(p, categories, query) }))
        .filter((x) => x.selection)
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
        <span className="sr-only" role="status">
          {query
            ? `${styles.length} suggested styles and ${matches.length} collections`
            : ""}
        </span>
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
              placeholder="Try black bra 34C or satin"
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
            {styles.map(({ p, selection }) => (
              <Link
                key={p.id}
                state={selection}
                to={"/product/" + encodeURIComponent(p.slug)}
              >
                <Photo p={withColour(p, selection.colour)} />
                <span>
                  {p.name}
                  <small className="searchPrice">{money(price(p))}</small>
                </span>
                <Icon name="arrow" />
              </Link>
            ))}
          </>
        )}
        {matches.length > 0 && <span className="label">Collections</span>}
        {matches.slice(0, searching && !query ? 5 : undefined).map((c) => (
          <Link key={c.id} to={shop(c)}>
            <CategoryPhoto category={c} products={products} />
            <span>{c.name}</span>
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
// Load checkout and support forms only when the customer opens one.
const customerPage = (name) =>
  lazy(() => import("./Customer").then((pages) => ({ default: pages[name] })));
const Checkout = customerPage("Checkout");
const Success = customerPage("Success");
const Track = customerPage("Track");
const Inquiry = customerPage("Inquiry");
const Info = customerPage("Info");

export default function App() {
  const [cart, setCart] = useState([]),
    [data, D] = useState(null),
    [failed, F] = useState(false),
    [busy, B] = useState(true),
    [panel, P] = useState(""),
    [notice, H] = useState("");
  const key = data?.testMode ? "aa-sample-v2" : "aa-cart";
  const storageKey = useRef(null);
  const [saved, setSaved] = useState([]);
  function loadSaved(key) {
    try {
      const list = JSON.parse(localStorage.getItem(key + "-saved"));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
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

  const lastQuery = useRef(""),
    main = useRef(null),
    lastPath = useRef(null),
    opener = useRef(null);
  function openPanel(e, mode) {
    opener.current = e.currentTarget;
    P(mode);
  }
  function closePanel() {
    P("");
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }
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
        const store = storefront(next);
        const nextKey = store.testMode ? "aa-sample-v2" : "aa-cart";
        if (storageKey.current !== nextKey) {
          storageKey.current = nextKey;
          setCart(load(nextKey));
          setSaved(loadSaved(nextKey));
        }
        D(store);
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
    const categoryChanged =
      new URLSearchParams(lastQuery.current).get("category") !==
      new URLSearchParams(loc.search).get("category");
    if (
      lastPath.current !== loc.pathname ||
      panel ||
      (categoryChanged && !document.activeElement?.matches("select"))
    ) {
      if (lastPath.current)
        requestAnimationFrame(() =>
          main.current?.focus({ preventScroll: true }),
        );
      window.scrollTo(0, 0);
    } else if (loc.pathname === "/shop") {
      const oldPage = new URLSearchParams(lastQuery.current).get("page");
      if (oldPage !== new URLSearchParams(loc.search).get("page")) {
        main.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    }
    lastPath.current = loc.pathname;
    lastQuery.current = loc.search;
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
      <main className="brand grid place-items-center w-full">
        <span role="status">Loading AA Garments…</span>
      </main>
    );
  const { settings: s, categories, products } = data;
  const savedCount = saved.filter(
    (id) =>
      categories.some((c) => id === "collection:" + c.id) ||
      products.some((p) => id === "product:" + p.id),
  ).length;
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
      <button
        className="browseLink"
        aria-expanded={panel === "menu"}
        onClick={(e) => openPanel(e, "menu")}
      >
        Collections <Icon name="down" />
      </button>
      <Link to="/shop">Shop all</Link>
      <Link to="/about">Our story</Link>
    </>
  );
  return (
    <Context.Provider
      value={{ ...data, cart, save, refresh, busy, saved, toggle }}
    >
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
          main.current?.scrollIntoView();
        }}
      >
        Skip to main content
      </a>
      <div className="strip" role="region" aria-label="Store information">
        <Icon name="moon" /> Women’s sleepwear &amp; intimates · Pakistan
      </div>
      <header className="masthead">
        <button
          className="hamb"
          aria-label="Menu"
          aria-expanded={panel === "menu"}
          onClick={(e) => openPanel(e, "menu")}
        >
          <Icon name="menu" />
        </button>
        <Link className="brand" to="/">
          <span className="wordmark">AA Garments</span>
        </Link>
        <nav aria-label="Main">{navLinks}</nav>
        <div className="tools">
          <Link className="trackingLink" to="/track">
            Track order
          </Link>
          <button
            aria-label="Search"
            aria-expanded={panel === "search"}
            onClick={(e) => openPanel(e, "search")}
          >
            <Icon name="search" />
          </button>
          <Link
            className="bag"
            to="/saved"
            aria-label={"Wishlist, " + savedCount + " saved"}
          >
            <Icon name="heart" />
            {savedCount > 0 && <b>{savedCount}</b>}
          </Link>
          <Link
            className="bag"
            to="/cart"
            aria-label={
              "Cart, " + cart.reduce((n, x) => n + x.qty, 0) + " items"
            }
          >
            <Icon name="bag" />
            {cart.length > 0 && <b>{cart.reduce((s, x) => s + x.qty, 0)}</b>}
          </Link>
        </div>
      </header>
      {panel && (
        <BrowsePanel
          mode={panel}
          close={closePanel}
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
      <nav className="quickNav" aria-label="Shopping">
        {[
          ["/", "Home", "home"],
          ["/shop", "Shop", "grid"],
          ["/saved", "Wishlist", "heart", savedCount],
          ["/track", "Track", "truck"],
          ["/cart", "Cart", "bag", cart.reduce((sum, x) => sum + x.qty, 0)],
        ].map(([to, label, icon, count]) => (
          <Link
            key={to}
            to={to}
            aria-current={loc.pathname === to ? "page" : undefined}
          >
            <Icon name={icon} />
            {label}
            {count > 0 && <b>{count}</b>}
          </Link>
        ))}
      </nav>
      <main id="content" tabIndex={-1} ref={main} aria-label="Store content">
        <Suspense
          fallback={
            <p className="wrap" role="status">
              Loading page…
            </p>
          }
        >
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
        </Suspense>
      </main>
      <footer>
        <div className="footgrid">
          <div>
            <Link className="brand" to="/">
              <span className="wordmark">AA Garments</span>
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
        <div className="footerEnd">
          <button
            onClick={() => {
              document
                .querySelector(".masthead .brand")
                ?.focus({ preventScroll: true });
              window.scrollTo(0, 0);
            }}
          >
            Back to top <Icon name="arrow" />
          </button>
        </div>
        <div className="row legal">
          © {new Date().getFullYear()} AA Garments <span>Pakistan · PKR</span>
        </div>
      </footer>
      {wa && (
        <a className="wa" href={wa} aria-label="WhatsApp">
          <Icon name="chat" />
        </a>
      )}
    </Context.Provider>
  );
}
