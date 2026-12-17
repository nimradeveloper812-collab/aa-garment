import { useState, useContext, createContext } from "react";
import { Helmet } from "react-helmet-async";
import {
  Link,
  useSearchParams,
  useNavigate,
  useParams,
} from "react-router-dom";
import { price, money, demo, whatsapp } from "./lib/catalog";
const Context = createContext(null);
const useShop = () => useContext(Context);
const shop = (c) => "/shop?category=" + encodeURIComponent(c.slug);
const path = (p) => "/product/" + encodeURIComponent(p.slug);
const asset = (s) =>
  location.protocol === "file:" ? "public/" + s : demo ? "/" + s : s;
const icons = {
  bag: "M4 7h16l1 15H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3",
  search: "M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0",
  menu: "M2 5h20M2 12h20M2 19h20",
  arrow: "M2 12h19m-7-7 7 7-7 7",
  chat: "M4 17 2 22l6-2a10 10 0 1 0-4-3M8 8q1 7 8 8",
  truck:
    "M1 17V5h14v12H7m8-9h4l4 5v4h-2M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m14 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};
function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
function Meta({ title, desc }) {
  return (
    <Helmet>
      <title>{title + " | AA Garments"}</title>
      <meta
        name="description"
        content={desc || title + " at AA Garments Pakistan."}
      />
      {demo && <meta name="robots" content="noindex" />}
    </Helmet>
  );
}
function Photo({ p, i = 0 }) {
  const src = p?.images[i];
  return src ? (
    <img
      loading="lazy"
      className="photo"
      src={asset(src)}
      alt={p.name + " — view " + (i + 1)}
      onError={(e) => {
        e.currentTarget.alt = "Photo unavailable";
      }}
    />
  ) : (
    <span className="photo grid place-items-center">AA</span>
  );
}
function Price({ p }) {
  return (
    <div className="price">
      {money(price(p))} {p.sale_price != null && <del>{money(p.price)}</del>}
    </div>
  );
}
function Cards({ rows }) {
  return rows.length ? (
    <div className="cards">
      {rows.map((p) => (
        <Link key={p.id} to={path(p)}>
          <div className="relative overflow-hidden">
            <Photo p={p} />
            {(!p.in_stock || p.sale_price != null) && (
              <small className="badge">
                {p.in_stock ? "Sale" : "Sold out"}
              </small>
            )}
          </div>
          <div className="caption">
            <h3>{p.name}</h3>
            <Price p={p} />
          </div>
        </Link>
      ))}
    </div>
  ) : (
    <p className="py-10">
      No products here yet.{" "}
      <Link className="underline" to="/shop">
        Browse all
      </Link>
    </p>
  );
}
// The category art stays available while the owner builds the live catalogue.
const categoryArt = {
  pjs: 0,
  lingerie: 1,
  "bridal-sets": 2,
  bras: 3,
  bottoms: 4,
  underwear: 5,
  tops: 6,
  "winter-nightwear": 9,
  shapewear: 10,
  stockings: 11,
};
function CategoryPhoto({ category, products }) {
  const product = products.find(
    (p) => p.category_id === category.id && p.images.length,
  );
  if (product || !Object.hasOwn(categoryArt, category.slug))
    return <Photo p={product} />;
  return (
    <img
      className="photo"
      loading="lazy"
      alt=""
      src={assetHero.replace("rose.jpg", categoryArt[category.slug] + ".jpg")}
    />
  );
}
function Home() {
  const { categories, products } = useShop();
  return (
    <>
      <Meta title="Women's sleepwear & lingerie" />
      <section className="hero">
        <img
          src={assetHero}
          alt="Rose satin pyjamas with ivory piping"
          fetchPriority="high"
        />
        <div>
          <span className="label">♡ &nbsp; The sleepwear edit</span>
          <h1>
            Soft days,
            <br />
            <em>sweeter nights.</em>
          </h1>
          <p>From satin PJs to delicate lace sets.</p>
          <Link className="btn" to="/shop">
            Shop now <Icon name="arrow" />
          </Link>
          {categories.find((c) => c.slug === "bridal-sets") && (
            <Link
              className="btn outlineBtn"
              to={shop(categories.find((c) => c.slug === "bridal-sets"))}
            >
              Shop bridal sets
            </Link>
          )}
        </div>
      </section>
      {products.length > 0 && (
        <section className="shelf center">
          <span className="label">Just in</span>
          <h2>New arrivals 💕</h2>
          <Cards rows={products.slice(0, 6)} />
          <Link className="btn outlineBtn" to="/shop">
            Shop all styles
          </Link>
        </section>
      )}
      <section className="wrap center">
        <h2>Shop by category</h2>
        {!products.length && (
          <p className="mb-6">Our first collection is coming soon.</p>
        )}
        <div className="categories">
          {categories.map((c) => (
            <Link key={c.id} to={shop(c)}>
              <CategoryPhoto category={c} products={products} />
              {c.name}
            </Link>
          ))}
        </div>
      </section>
      {products.length > 6 && (
        <section className="shelf center">
          <span className="label">More to explore</span>
          <h2>Our picks 🎀</h2>
          <Cards rows={products.slice(6, 12)} />
        </section>
      )}
    </>
  );
}
const assetHero =
  location.protocol === "file:" ? "public/rose.jpg" : "/rose.jpg";
function Shop() {
  const { products, categories } = useShop();
  const [q, set] = useSearchParams();
  const update = (key, value) => {
    const n = new URLSearchParams(q);
    n.delete("page");
    if (value) n.set(key, value);
    else n.delete(key);
    set(n);
  };
  const filter = q.get("category"),
    sort = q.get("sort");
  const cat = categories.find((c) => c.slug === filter);
  const rows = products.filter(
    (p) =>
      (!filter || p.category_id === cat?.id) &&
      p.name.toLowerCase().includes((q.get("q") || "").toLowerCase().trim()),
  );
  if (sort)
    rows.sort((a, b) => (price(a) - price(b)) * (sort === "low" ? 1 : -1));
  const pages = Math.ceil(rows.length / 8),
    page = Math.max(1, Math.min(pages, parseInt(q.get("page")) || 1));
  return (
    <section className="wrap">
      <Meta title={cat?.name || "Shop all"} />
      <h1>{cat?.name || "Shop all"}</h1>
      <div className="row filters">
        <select
          aria-label="Category"
          value={filter || ""}
          onChange={(e) => update("category", e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort || ""}
          onChange={(e) => update("sort", e.target.value)}
        >
          <option value="">Newest</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
        </select>
      </div>
      {q.get("q") && (
        <button onClick={() => update("q", "")}>Search: {q.get("q")} ×</button>
      )}
      <Cards rows={rows.slice((page - 1) * 8, page * 8)} />
      {pages > 1 && (
        <div className="row mt-6">
          <button
            disabled={page === 1}
            onClick={() => update("page", page - 1)}
          >
            ← Previous
          </button>
          {page} / {pages}
          <button
            disabled={page === pages}
            onClick={() => update("page", page + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </section>
  );
}
function Qty({ n, set }) {
  return (
    <div className="qty">
      <button
        aria-label="Decrease"
        disabled={n <= 1}
        onClick={() => set(n - 1)}
      >
        −
      </button>
      {n}
      <button
        aria-label="Increase"
        disabled={n >= 99}
        onClick={() => set(n + 1)}
      >
        +
      </button>
    </div>
  );
}
function Product() {
  const { slug } = useParams(),
    { products, cart, save, settings } = useShop(),
    nav = useNavigate();
  const p = products.find((p) => p.slug === slug);
  const [size, S] = useState(""),
    [n, N] = useState(1),
    [i, I] = useState(0),
    [msg, M] = useState("");
  if (!p) return <Missing />;
  function add(go) {
    if (!size) return M("Please choose a size first.");
    const item = cart.find((x) => x.product_id === p.id && x.size === size);
    if ((item?.qty || 0) + n > 99) return M("Maximum 99 per size.");
    save(
      item
        ? cart.map((x) => (x === item ? { ...x, qty: x.qty + n } : x))
        : [...cart, { product_id: p.id, size, qty: n }],
    );
    if (go) nav("/checkout");
    else M("Added to cart.");
  }
  return (
    <section className="wrap detail">
      <Meta title={p.name} desc={p.description} />
      <Helmet>
        <meta property="og:title" content={p.name+" | AA Garments"}/>
        <meta property="og:type" content="product"/>
        <meta property="og:description" content={p.description || p.name}/>
        <meta property="og:url" content={location.href.split("?")[0]}/>
        {p.images[0] && <meta property="og:image" content={new URL(asset(p.images[0]),location.href).href}/>}
      </Helmet>
      <div>
        <Photo p={p} i={i} />
        {p.images.length > 1 &&
          p.images.map((src, j) => (
            <button
              key={src}
              className={"thumb " + (i === j ? "chosen" : "")}
              onClick={() => I(j)}
            >
              <Photo p={p} i={j} />
            </button>
          ))}
      </div>
      <div>
        <Link to="/shop">← Shop all</Link>
        <h1>{p.name}</h1>
        <Price p={p} />
        <p className="my-5 whitespace-pre-line">{p.description}</p>
        {p.in_stock && p.sizes?.length ? (
          <>
            <strong>Choose size</strong>
            <div className="flex flex-wrap gap-2 my-3">
              {p.sizes.map((s) => (
                <button
                  className={"size " + (s === size ? "chosen" : "")}
                  aria-pressed={s === size}
                  key={s}
                  onClick={() => {
                    S(s);
                    M("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <Qty n={n} set={N} />
            <button className="btn w-full mt-5" onClick={() => add(false)}>
              Add to cart
            </button>
            <button
              className="btn outlineBtn w-full mt-3"
              onClick={() => add(true)}
            >
              Buy now
            </button>
            <p role="status" className="my-3">
              {msg}{" "}
              {msg === "Added to cart." && (
                <Link className="underline" to="/cart">
                  View cart
                </Link>
              )}
            </p>
          </>
        ) : (
          <p>Sold out</p>
        )}
        {whatsapp(settings, p) ? (
          <a className="underline" href={whatsapp(settings, p)}>
            Ask on WhatsApp
          </a>
        ) : (
          <small>WhatsApp support is not set up yet.</small>
        )}
      </div>
    </section>
  );
}
function Cart() {
  const { cart, products, save, settings, refresh, busy } = useShop();
  const items = cart.map((x) => {
    const p = products.find((p) => p.id === x.product_id);
    return { x, p, ok: p?.in_stock && p.sizes?.includes(x.size) };
  });
  const total = items.reduce(
    (s, { x, p, ok }) => s + (ok ? price(p) * x.qty : 0),
    0,
  );
  return (
    <section className="wrap max-w-3xl">
      <Meta title="Your cart" />
      <h1>Your cart</h1>
      {!items.length ? (
        <p>Your cart is empty.</p>
      ) : (
        <>
          <button onClick={refresh} disabled={busy}>
            {busy ? "Checking…" : "Refresh prices and stock"}
          </button>
          {items.map(({ x, p, ok }) => (
            <div className="line" key={JSON.stringify([x.product_id, x.size])}>
              <Photo p={p} />
              <div>
                {p ? <Link to={path(p)}>{p.name}</Link> : "Product unavailable"}{" "}
                · {x.size}
                {ok ? (
                  <>
                    <Price p={p} />
                    <Qty
                      n={x.qty}
                      set={(qty) =>
                        save(cart.map((a) => (a === x ? { ...x, qty } : a)))
                      }
                    />
                  </>
                ) : (
                  <p>Unavailable in this size. Please remove.</p>
                )}
              </div>
              <div>
                {ok && money(price(p) * x.qty)}
                <button
                  className="block underline"
                  onClick={() => save(cart.filter((a) => a !== x))}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <div className="row my-6">
            <strong>Subtotal</strong>
            {money(total)}
          </div>
          {settings.delivery_fee != null && (
            <p>
              Delivery:{" "}
              {money(
                settings.free_delivery_above != null &&
                  total >= settings.free_delivery_above
                  ? 0
                  : settings.delivery_fee,
              )}
            </p>
          )}
          {items.every((i) => i.ok) &&
          settings.delivery_fee != null &&
          items.length <= 40 ? (
            <Link className="btn w-full mt-5" to="/checkout">
              Checkout
            </Link>
          ) : (
            <p className="my-4">
              {items.length > 40
                ? "Please keep your cart to 40 lines or fewer."
                : settings.delivery_fee == null
                  ? "Checkout will open when delivery rates are ready."
                  : "Remove unavailable items to continue."}
            </p>
          )}{" "}
        </>
      )}
      <Link className="btn mt-6" to="/shop">
        Continue shopping
      </Link>
    </section>
  );
}
function Missing() {
  return (
    <section className="wrap">
      <Meta title="Page not found" />
      <h1>Page not found</h1>
      <Link to="/shop">Return to shop</Link>
    </section>
  );
}
export {
  Context,
  Home,
  Shop,
  Cart,
  Product,
  Missing,
  Icon,
  shop,
  useShop,
  Meta,
  Photo,
};
