import { stockFor } from "./lib/stock";
import { quote } from "./lib/orders";
import { dimensions, palette, variant, unique } from "./lib/variants";
import { useEffect, useRef, useState, useContext, createContext } from "react";
import { Helmet } from "react-helmet-async";
import {
  Link,
  useSearchParams,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { price, money, demo, whatsapp } from "./lib/catalog";
import { photoIndex } from "./lib/productPhotos";
import { instagram } from "./lib/reelStyles";
const Context = createContext(null);
const useShop = () => useContext(Context);
const shop = (c) => "/shop?category=" + encodeURIComponent(c.slug);
const path = (p) => "/product/" + encodeURIComponent(p.slug);
const asset = (s) =>
  location.protocol === "file:"
    ? s.startsWith("data:image/")
      ? s
      : "public/" + s
    : demo
      ? "/" + s
      : s;
const icons = {
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2.5 6.5 2.5 8.5h-17C3.5 15.5 6 15 6 9ZM10 20a2.3 2.3 0 0 0 4 0",
  box: "m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4",
  play: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4Z",
  tag: "M3 3h8l10 10-8 8L3 11ZM8 8h.1",
  layers: "M2 7 12 2l10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  check: "M4 12l5 5L20 6",
  plus: "M12 4v16M4 12h16",
  sliders:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  close: "M5 5l14 14M5 19 19 5",
  expand: "M3 3h18v18H3Z",
  diagonal: "M5 19 19 5M5 5h14v14",
  home: "M3 10 12 2l9 8v11h-6v-7H9v7H3Z",
  grid: "M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
  down: "M5 9l7 7 7-7",
  zoom: "M10 6v8M6 10h8M16 16l6 6M18.5 10a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0",
  heart: "M12 21 3 12C-3 4 7 0 12 6 17 0 27 4 21 12Z",
  moon: "M19 17A10 10 0 0 1 8 2a10 10 0 1 0 11 15ZM17 2Q17 7 22 7Q17 7 17 12Q17 7 12 7Q17 7 17 2ZM10 12v3m-1.5-1.5h3",
  stars: "M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3ZM19 2v6m-3-3h6",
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
export function withColour(p, colour) {
  if (!p || !colour || !p.images.length) return p;
  const i = photoIndex(p, colour);
  return { ...p, images: [p.images[i]], photoColours: [p.photoColours[i]] };
}
const photoAlt = (p, i) =>
  p.name + " — " + (p.photoColours?.[i] || "view " + (i + 1));
function Photo({ p, i = 0 }) {
  const src = p?.images[i];
  return src ? (
    <img
      loading="lazy"
      className="photo"
      src={asset(src)}
      alt={photoAlt(p, i)}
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
function Favorite({ item, category = false }) {
  const { saved, toggle } = useShop();
  const id = (category ? "collection:" : "product:") + item.id;
  return (
    <button
      type="button"
      className="favorite"
      aria-label={"Save " + item.name}
      aria-pressed={saved.includes(id)}
      onClick={() => toggle(id)}
    >
      <Icon name="heart" />
    </button>
  );
}
function QuickShop({ item, selection, close, editing }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="quickShop"
      ref={ref}
      aria-label={(editing ? "Edit " : "Quick shop ") + item.name}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <button
          className="dismissShop"
          aria-label="Close quick shop"
          onClick={close}
        >
          <Icon name="close" />
        </button>
        <Product
          quick={item}
          initial={selection}
          editing={editing}
          close={close}
        />
      </div>
    </dialog>
  );
}
function Cards({ rows, selections }) {
  const choice = (p) => selections?.get(p.id) || {};
  const [item, open] = useState(null);
  return rows.length ? (
    <>
      {item && (
        <QuickShop
          item={item}
          selection={choice(item)}
          close={() => open(null)}
        />
      )}
      <div className="cards">
        {rows.map((p) => (
          <article key={p.id} className="relative styleCard">
            <Link to={path(p)} state={choice(p)}>
              <div className="relative overflow-hidden">
                <Photo p={withColour(p, choice(p).colour)} />
                {(!p.in_stock || p.sale_price != null) && (
                  <small className="badge">
                    {p.in_stock
                      ? p.price > p.sale_price && p.price > 0
                        ? Math.round((1 - p.sale_price / p.price) * 100) +
                          "% off"
                        : "Sale"
                      : "Sold out"}
                  </small>
                )}
              </div>
              <div className="caption">
                <p className="styleName">{p.name}</p>
                <Price p={p} />
                <Colours p={p} />
              </div>
            </Link>
            {p.in_stock && p.sizes?.length > 0 && (
              <button
                className="quickAdd"
                aria-label={"Choose options for " + p.name}
                onClick={() => open(p)}
              >
                <Icon name="bag" />
                <span>Choose options</span>
              </button>
            )}
            <Favorite item={p} />
          </article>
        ))}
      </div>
    </>
  ) : (
    <p className="py-10">
      No styles match these choices. Try another size or colour.{" "}
      <Link className="underline" to="/shop">
        Browse all
      </Link>
    </p>
  );
}
// The category art stays available while the owner builds the live catalogue.
const categoryImages = {
  pjs: "edit-0.jpg",
  bras: "collection-bras.jpg",
  lingerie: "collection-lingerie.jpg",
  "bridal-sets": "edit-1.jpg",
  underwear: "collection-underwear.jpg",
  "winter-nightwear": "collection-winter-nightwear.jpg",
  tops: "collection-tops.jpg",
  shapewear: "collection-shapewear.jpg",
  bottoms: "18.jpg",
  stockings: "11.jpg",
};
function CategoryPhoto({ category, products }) {
  const { testMode } = useShop();
  if (testMode && Object.hasOwn(categoryImages, category.slug))
    return (
      <img
        className="photo"
        loading="lazy"
        alt=""
        src={assetHero.replace("rose.jpg", categoryImages[category.slug])}
      />
    );
  const product = products.find(
    (p) => p.category_id === category.id && p.images.length,
  );
  return <Photo p={product} />;
}
function Collections({ items, rail = false }) {
  const { products } = useShop();
  const ref = useRef(null);
  const [canScroll, setCanScroll] = useState(false);
  useEffect(() => {
    if (!rail) return;
    const node = ref.current;
    const observer = new ResizeObserver(() => {
      setCanScroll(node.scrollWidth > node.clientWidth + 1);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [rail, items.length]);
  function move(direction) {
    const el = ref.current;
    const end = el.scrollWidth - el.clientWidth;
    const step = el.children[1].offsetLeft - el.children[0].offsetLeft;
    const left =
      direction > 0 && el.scrollLeft >= end - 2
        ? 0
        : direction < 0 && el.scrollLeft <= 2
          ? end
          : el.scrollLeft + direction * step;
    el.scrollTo({ left });
  }
  return (
    <>
      {rail && (
        <div className="railTitle">
          <h2>
            Shop by <em>category</em>
          </h2>
          <Link className="allLink" to="/shop">
            View all
          </Link>
          {canScroll && items.length > 1 && (
            <div className="arrows">
              <button aria-label="Previous categories" onClick={() => move(-1)}>
                <Icon name="arrow" />
              </button>
              <button aria-label="Next categories" onClick={() => move(1)}>
                <Icon name="arrow" />
              </button>
            </div>
          )}
        </div>
      )}
      <div ref={ref} className={"categories" + (rail ? " rail" : "")}>
        {items.map((c) => (
          <article className="relative" key={c.id}>
            <Link to={shop(c)}>
              <div className="crop">
                <CategoryPhoto category={c} products={products} />
              </div>
              <span className="tileLabel">
                {c.name}
                <Icon name="arrow" />
              </span>
            </Link>
            {!rail && <Favorite item={c} category />}
          </article>
        ))}
      </div>
    </>
  );
}
function Saved() {
  const { saved, products, categories } = useShop();
  const styles = products.filter((p) => saved.includes("product:" + p.id));
  const groups = categories.filter((c) => saved.includes("collection:" + c.id));
  return (
    <section className="wrap center">
      <Meta title="Wishlist" />
      <Helmet>
        <meta name="robots" content="noindex" />
      </Helmet>
      <h1>Wishlist</h1>
      {styles.length + groups.length === 0 && (
        <>
          <div className="savedIntro">
            <Icon name="heart" />
            <p>
              Tap the heart on a collection or style to save it on this device.
            </p>
          </div>
          <Collections items={categories.slice(0, 5)} />
        </>
      )}
      {styles.length > 0 && <Cards rows={styles} />}
      {groups.length > 0 && <Collections items={groups} />}
      <Link className="btn mt-6" to="/shop">
        Explore the shop <Icon name="arrow" />
      </Link>
    </section>
  );
}
const edits = [
  {
    label: "Sleepwear & intimates",
    title: "Slow mornings,",
    accent: "softer nights.",
    copy: "Discover satin pyjamas, delicate lingerie and everyday essentials made for comfort.",
    image: "rose-morning.jpg",
    alt: "Rose satin pyjamas with ivory piping in soft window light",
    look: "rose-satin-pj-set",
  },
  {
    slug: "bridal-sets",
    label: "Bridal robes",
    title: "A touch",
    accent: "of satin.",
    copy: "Explore satin robes with lace cuffs and soft ties for your wedding morning.",
    image: "edit-1.jpg",
    alt: "Champagne satin robe with lace trim",
    action: "Shop bridal sets",
  },
  {
    slug: "lingerie",
    label: "Lingerie",
    title: "Delicate",
    accent: "lace.",
    copy: "Discover lace details and soft satin in our lingerie collection.",
    image: "collection-lingerie.jpg",
    look: "ruby-lace-slip",
    alt: "Deep red satin slip with lace trim",
    action: "Explore lingerie",
  },
];
function ShoppingGuide() {
  const [ur, setUr] = useState(false);
  const steps = ur
    ? [
        [
          "پسند کا لباس چنیں",
          "شاپ میں فلٹرز کی مدد سے رنگ اور سائز تلاش کریں۔ تفصیل دیکھنے کے لیے تصویر پر ٹیپ کریں۔",
        ],
        [
          "سائز اور رنگ منتخب کریں",
          "مثلاً 34C میں 34 بینڈ سائز ہے اور C کپ سائز۔ رنگ اور تعداد چن کر Add to cart دبائیں۔",
        ],
        [
          "آرڈر کی تصدیق کریں",
          "کارٹ میں کل رقم اور ڈیلیوری چارجز دیکھیں۔ چیک آؤٹ پر پتہ اور ادائیگی کا طریقہ منتخب کریں۔ آرڈر نمبر محفوظ رکھیں۔",
        ],
      ]
    : [
        [
          "Find a style",
          "Filter by size or colour in the shop. Tap a photo for details or select Choose options to pick a size and colour.",
        ],
        [
          "Choose your fit",
          "Pick your size, colour and quantity. For a 34C bra, select band 34 and cup C. Then choose Add to cart.",
        ],
        [
          "Review your order",
          "Check the total with delivery in your cart. At checkout, enter your address and choose a payment method. Save your order number for tracking.",
        ],
      ];
  return (
    <section
      className="wrap buyingGuide"
      id="buying-guide"
      aria-labelledby="guideTitle"
    >
      <div className="guideHeader">
        <h2 id="guideTitle" tabIndex={-1} lang={ur ? "ur" : "en"}>
          {ur ? (
            "خریداری کا طریقہ"
          ) : (
            <>
              How to <em>shop</em>
            </>
          )}
        </h2>
        <div role="group" aria-label="Shopping guide language">
          {["English", "اردو"].map((language, i) => (
            <button
              key={language}
              lang={i ? "ur" : "en"}
              aria-pressed={ur === !!i}
              onClick={() => setUr(!!i)}
            >
              {language}
            </button>
          ))}
        </div>
      </div>
      <ol dir={ur ? "rtl" : "ltr"} lang={ur ? "ur" : "en"}>
        {steps.map(([title, copy], i) => (
          <li key={title}>
            <Icon name={["search", "heart", "bag"][i]} />
            <h3>
              {i + 1}. {title}
            </h3>
            <p>{copy}</p>
          </li>
        ))}
      </ol>
      <div
        className="guideLinks"
        lang={ur ? "ur" : "en"}
        dir={ur ? "rtl" : "ltr"}
      >
        <Link to="/shop">
          {ur ? "خریداری شروع کریں" : "Shop all styles"} <Icon name="arrow" />
        </Link>
        <Link to="/inquiry">
          {ur ? "سائز کے بارے میں پوچھیں" : "Ask about sizing"}
        </Link>
      </div>
    </section>
  );
}
export function OrderSteps({ step }) {
  return (
    <ol className="orderSteps" aria-label="Order progress">
      {["Cart", "Checkout", "Confirmation"].map((label, i) => (
        <li
          key={label}
          aria-current={step === i ? "step" : undefined}
          className={i <= step ? "reached" : ""}
        >
          <span>{i < step ? "✓" : i + 1}</span>
          {i === 0 && step === 1 ? <Link to="/cart">{label}</Link> : label}
        </li>
      ))}
    </ol>
  );
}
function Feature() {
  const { categories, products } = useShop();
  const [active, choose] = useState(0);
  const slides = edits.filter(
    (e) => !e.slug || categories.some((c) => c.slug === e.slug),
  );
  const slide = slides[active] || slides[0];
  const category = categories.find((c) => c.slug === slide.slug);
  const touch = useRef(null);
  const look = products.find((p) => p.slug === slide.look);
  return (
    <section
      className={"campaign editorial " + (slide.slug || "rose")}
      aria-label="Featured collections"
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        touch.current = e.touches.length === 1 ? e.touches[0] : null;
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const end = e.changedTouches[0];
        const dx = end.clientX - start.clientX;
        if (
          Math.abs(dx) > 55 &&
          Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY)
        )
          choose(
            (slides.indexOf(slide) - Math.sign(dx) + slides.length) %
              slides.length,
          );
      }}
    >
      <img
        key={slide.image}
        src={assetHero.replace("rose.jpg", slide.image)}
        alt={slide.alt}
        fetchPriority="high"
      />
      <div>
        <div className="campaignCopy" aria-live="polite" aria-atomic="true">
          <span className="label">
            <Icon name="stars" /> {slide.label}
          </span>
          <h1>
            {slide.title}
            <br />
            <em>{slide.accent}</em>
          </h1>
          <p>{slide.copy}</p>
          <div className="heroLinks">
            <Link className="btn" to={category ? shop(category) : "/shop"}>
              {slide.action ||
                (products.length
                  ? "Shop all styles"
                  : "Explore collections")}{" "}
              <Icon name="arrow" />
            </Link>
            {products.some((p) => p.reel) ? (
              <Link className="shopReels" to={reelsPath}>
                <Icon name="play" /> Shop Reels
              </Link>
            ) : (
              <GuideLink />
            )}
          </div>
        </div>
        {slides.length > 1 && (
          <div className="pager">
            <div
              className="segments"
              role="group"
              aria-label="Choose a collection"
            >
              <span>0{slides.indexOf(slide) + 1}</span>
              {slides.map((item, i) => (
                <button
                  key={item.label}
                  aria-label={item.label}
                  aria-pressed={item === slide}
                  onClick={() => choose(i)}
                  title={item.label}
                >
                  <span className="progressLine" />
                </button>
              ))}
              <span>0{slides.length}</span>
            </div>
            <div className="slideArrows">
              {[-1, 1].map((step) => (
                <button
                  key={step}
                  aria-label={step < 0 ? "Previous slide" : "Next slide"}
                  onClick={() =>
                    choose(
                      (slides.indexOf(slide) + step + slides.length) %
                        slides.length,
                    )
                  }
                >
                  <Icon name="arrow" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {look && (
        <Link to={path(look)} className="lookLink">
          <Icon name="bag" />
          Shop the look
          <Icon name="diagonal" />
        </Link>
      )}
    </section>
  );
}
function GuideLink() {
  return (
    <button
      className="guideJump"
      onClick={() => {
        document.getElementById("guideTitle")?.focus({ preventScroll: true });
        document
          .getElementById("buying-guide")
          ?.scrollIntoView({ block: "center" });
      }}
    >
      How to shop
    </button>
  );
}
function FitGuide({ to = "/inquiry", bra = false }) {
  return (
    <details className="fit">
      <summary>
        Size guide <Icon name="down" />
      </summary>
      <p>Use a soft tape and keep it level. Leave room to breathe.</p>
      <dl>
        {bra && (
          <>
            <dt>Band</dt>
            <dd>Measure snugly around your ribcage just below your bust.</dd>
          </>
        )}
        <dt>Bust</dt>
        <dd>Measure around the fullest part of your chest.</dd>
        {bra ? (
          <>
            <dt>Reading a bra size</dt>
            <dd>
              For 34C, choose band 34 and cup C. Check the size label of a bra
              that fits you well.
            </dd>
          </>
        ) : (
          <>
            <dt>Waist</dt>
            <dd>Measure your natural waist, just above your navel.</dd>
            <dt>Hips</dt>
            <dd>Measure around the widest part of your hips.</dd>
          </>
        )}
      </dl>
      <p>
        Fit varies by style. Ask us for the garment measurements before choosing
        a size.
      </p>
      <Link className="underline" to={to}>
        Get sizing help
      </Link>
    </details>
  );
}
const departments = {
  Sleepwear: ["pjs", "winter-nightwear"],
  "Bridal & lingerie": ["bridal-sets", "lingerie"],
  Loungewear: ["tops", "bottoms"],
  Essentials: ["bras", "underwear", "shapewear", "stockings"],
};
const reelCollection = "Shop Reels";
export const reelsPath =
  "/shop?department=" + encodeURIComponent(reelCollection);
function inGroup(categories, name, p) {
  if (name === reelCollection) return Boolean(p.reel);
  return (
    !name ||
    departments[name]?.includes?.(
      categories.find((c) => c.id === p.category_id)?.slug,
    )
  );
}
function DepartmentLinks({ active, onChange }) {
  const { categories, products } = useShop();
  const options = Object.keys(departments).filter((d) =>
    products.some((p) => inGroup(categories, d, p)),
  );
  if (products.some((p) => p.reel)) options.unshift(reelCollection);
  return (
    <div className="departments" role="group" aria-label="Browse by department">
      {["", ...options].map((value) => (
        <button
          key={value}
          aria-pressed={active === value}
          onClick={() => onChange(value)}
        >
          {value || "All styles"}
        </button>
      ))}
    </div>
  );
}
function CollectionEdit() {
  const { categories, products } = useShop();
  const order = Object.keys(categoryImages);
  const rank = (c) =>
    order.includes(c.slug) ? order.indexOf(c.slug) : order.length;
  const visible = categories.filter(
    (c) => !products.length || products.some((p) => p.category_id === c.id),
  );
  return (
    <section className="wrap collectionsShelf" aria-label="Shop by category">
      <Collections items={visible.sort((a, b) => rank(a) - rank(b))} rail />
    </section>
  );
}
function Highlights() {
  const { products, categories } = useShop();
  const [active, choose] = useState("");
  const rows = products.filter((p) => inGroup(categories, active, p));
  return (
    <section className="wrap highlights">
      <div className="row">
        <h2>
          New <em>arrivals</em>
        </h2>
        <Link to="/shop" className="allLink">
          View all
        </Link>
      </div>

      <DepartmentLinks active={active} onChange={choose} />
      <Cards rows={rows.slice(0, 8)} />
      <Link
        className="btn outlineBtn"
        to={active ? "/shop?department=" + encodeURIComponent(active) : "/shop"}
      >
        Browse {rows.length} {rows.length === 1 ? "style" : "styles"}{" "}
        <Icon name="arrow" />
      </Link>
    </section>
  );
}
function Home() {
  const { categories, products } = useShop();
  return (
    <>
      <Meta
        title="Women’s sleepwear & lingerie"
        desc="Explore AA Garments Pakistan for satin pyjamas, lingerie, bridal sets and everyday essentials."
      />
      <Feature />
      {categories.length > 0 && <CollectionEdit />}
      <ShoppingFinder />
      {products.length > 0 && <Highlights />}
      <ShoppingGuide />
      <section className="storyBand">
        <div className="storyPhotos">
          {["7", "8"].map((id, i) => (
            <img
              loading="lazy"
              key={id}
              src={assetHero.replace("rose.jpg", id + ".jpg")}
              alt={i ? "Burgundy satin and lace" : "Midnight blue pyjamas"}
            />
          ))}
        </div>
        <div className="storyWords">
          <span className="label">The fabric guide</span>
          <h2>
            Satin <em>or</em> lace?
          </h2>
          <p>
            Satin has a smooth surface and catches the light as you move. Lace
            adds texture, with open patterns that can be sheer.
          </p>
          <p>
            For a relaxed fit, ask about the cut and stretch of your favourite
            piece.
          </p>
          <Link to="/inquiry" className="btn">
            Ask about a style <Icon name="arrow" />
          </Link>
        </div>
      </section>
      <section className="assistance">
        <Link to="/inquiry">
          <Icon name="chat" />
          <span>
            Ask about sizing<small>Get help finding your fit</small>
          </span>
        </Link>
        <Link to="/track">
          <Icon name="truck" />
          <span>
            Track your order<small>Check your latest order status</small>
          </span>
        </Link>
        <Link to="/saved">
          <Icon name="heart" />
          <span>
            Your wishlist<small>Revisit your favourites</small>
          </span>
        </Link>
      </section>
    </>
  );
}
const assetHero =
  location.protocol === "file:" ? "public/rose.jpg" : "/rose.jpg";
export function matchesCategory(c, term) {
  const synonyms = {
    pjs: "pjs pyjamas pajamas night suits sleepwear satin",
    lingerie: "lace slips",
    "bridal-sets": "robes wedding",
    "winter-nightwear": "fleece warm",
  };
  return (c.name.toLowerCase() + " " + (synonyms[c.slug] || "")).includes(
    term.trim().toLowerCase(),
  );
}
// A result must satisfy the query and every filter on the same available combination.
export function findSelection(p, categories, query = "", filters = {}) {
  const category = categories.find((c) => c.id === p.category_id);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const title = (
    p.name + (p.reel ? " instagram reels " + (p.styleCode || "") : "")
  ).toLowerCase();
  const shadeWords = new Set(
    terms.length
      ? p.sizes.flatMap((v) => variant(v).colour.toLowerCase().split(" "))
      : [],
  );
  const words = terms.filter(
    (t) =>
      t.length === 1 ||
      shadeWords.has(t) ||
      (!title.includes(t) && !(category && matchesCategory(category, t))),
  );
  if (!terms.length && !filters.size && !filters.cup && !filters.colour)
    return {};
  for (const value of p.sizes || []) {
    if (filters.available && !stockFor(p, value)) continue;
    const { size, cup, colour, fit } = variant(value);
    if (
      (filters.size && filters.size !== size && filters.size !== fit) ||
      (filters.cup && filters.cup !== cup) ||
      (filters.colour && filters.colour !== colour)
    )
      continue;
    const tokens = [fit, size, cup, ...colour.split(" ")].map((w) =>
      w.toLowerCase(),
    );
    if (!words.every((t) => tokens.includes(t))) continue;
    const result = {};
    const has = (text) => text && terms.includes(text.toLowerCase());
    if (filters.size || has(size) || has(fit)) result.size = size;
    if (
      cup &&
      (filters.cup ||
        has(fit) ||
        filters.size === fit ||
        (has(cup) && has(size)))
    )
      result.cup = cup;
    if (
      filters.colour ||
      (colour &&
        (" " + terms.join(" ") + " ").includes(
          " " + colour.toLowerCase() + " ",
        ))
    )
      result.colour = colour;
    return result;
  }
  return null;
}
function ShoppingFinder() {
  const rail = useRef(null);
  const { products, categories } = useShop();
  const [mode, choose] = useState("Colour");
  const [band, setBand] = useState("");
  const [cup, setCup] = useState("");
  const rows = products
    .filter((p) => p.in_stock)
    .flatMap((p) =>
      (p.sizes || []).filter((v) => stockFor(p, v) > 0).map(variant),
    );
  const colours = unique(rows.map((v) => v.colour));
  const sizes = unique(rows.filter((v) => !v.cup).map((v) => v.size));
  const bands = unique(rows.filter((v) => v.cup).map((v) => v.size));
  const cups = unique(
    rows.filter((v) => !band || band === v.size).map((v) => v.cup),
  );
  const modes = Object.entries({
    Colour: colours,
    Size: sizes,
    "Bra fit": bands,
  })
    .filter(([, v]) => v.length)
    .map(([k]) => k);
  const active = modes.includes(mode) ? mode : modes[0];
  if (!active) return null;
  return (
    <section className="fitFinder" aria-label="Shop by preference">
      <div className="finderTabs">
        <strong>Shop by</strong>
        <div role="group" aria-label="Choose how to shop">
          {modes.map((key) => (
            <button
              key={key}
              aria-pressed={active === key}
              onClick={() => choose(key)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      {active === "Bra fit" ? (
        <form
          action=""
          className="braFinder"
          onSubmit={(e) => e.preventDefault()}
        >
          <select
            aria-label="Choose band size"
            value={band}
            onChange={(e) => {
              setBand(e.target.value);
              setCup("");
            }}
          >
            <option value="">Band size</option>
            {bands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
          <select
            aria-label="Choose cup size"
            value={cup}
            onChange={(e) => setCup(e.target.value)}
          >
            <option value="">Cup size</option>
            {cups.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Link
            className="btn"
            to={
              "/shop?" +
              new URLSearchParams({
                stock: "yes",
                ...(band && { size: band }),
                ...(cup && { cup }),
                ...(!band &&
                  !cup &&
                  categories.some((c) => c.slug === "bras") && {
                    category: "bras",
                  }),
              })
            }
          >
            Shop {band || cup ? band + cup : "bras"} <Icon name="arrow" />
          </Link>
        </form>
      ) : (
        <nav
          className="shadeLinks"
          aria-label={"Shop by " + active.toLowerCase()}
        >
          {active === "Colour" && (
            <button
              aria-label="Previous colours"
              onClick={() =>
                rail.current.scrollBy({ left: -rail.current.clientWidth * 0.8 })
              }
            >
              <Icon name="arrow" />
            </button>
          )}
          <div key={active} ref={rail}>
            {(active === "Colour" ? colours : sizes).map((c) => (
              <Link
                key={c}
                className={active === "Size" ? "finderSize" : ""}
                to={
                  "/shop?stock=yes&" +
                  active.toLowerCase() +
                  "=" +
                  encodeURIComponent(c)
                }
              >
                {active === "Colour" && <Swatch name={c} />}
                {c}
              </Link>
            ))}
          </div>
          {active === "Colour" && (
            <button
              aria-label="More colours"
              onClick={() =>
                rail.current.scrollBy({ left: rail.current.clientWidth * 0.8 })
              }
            >
              <Icon name="arrow" />
            </button>
          )}
        </nav>
      )}
      <GuideLink />
    </section>
  );
}
function Shop() {
  const { products, categories } = useShop();
  const [q, set] = useSearchParams();
  const [expanded, toggle] = useState(false);
  const large = q.get("view") === "large";
  const update = (key, value) => {
    const n = new URLSearchParams(q);
    if (key !== "view") n.delete("page");
    if (key === "department" || key === "category") {
      if (key === "department") n.delete("category");
      else if (n.get("department") !== reelCollection) n.delete("department");
      n.delete("size");
      n.delete("cup");
      n.delete("colour");
    }
    if (value) n.set(key, value);
    else n.delete(key);
    set(n, { replace: key === "view" });
  };
  const filter = q.get("category"),
    sort = q.get("sort");
  const cat = categories.find((c) => c.slug === filter);
  const term = (q.get("q") || "").trim().toLowerCase();
  const groups = categories.filter((c) => matchesCategory(c, term));
  if (
    !products.length ||
    (cat && !products.some((p) => p.category_id === cat.id))
  )
    return (
      <section className="wrap center">
        <Meta title={cat?.name || "Collections"} />
        {cat ? (
          <>
            <div className="launch">
              <CategoryPhoto category={cat} products={products} />
              <div>
                <Link to="/shop" className="underline">
                  All collections
                </Link>
                <h1>{cat.name}</h1>
                <p>
                  This collection is coming soon. Ask us about sizes, colours or
                  availability.
                </p>
                <Link
                  className="btn mt-6"
                  to={"/inquiry?collection=" + encodeURIComponent(cat.slug)}
                >
                  Ask about {cat.name}
                </Link>
                <Favorite item={cat} category />
                <FitGuide
                  to={"/inquiry?collection=" + encodeURIComponent(cat.slug)}
                />
              </div>
            </div>
            {categories.length > 1 && (
              <section className="moreCollections">
                <h2>
                  Explore other <em>collections</em>
                </h2>
                <Collections
                  items={categories.filter((c) => c.id !== cat.id).slice(0, 5)}
                />
              </section>
            )}
          </>
        ) : (
          <>
            <h1>{term ? "Search results" : "Collections"}</h1>
            <p>
              {term
                ? "Results for “" + term + "”"
                : "Our first styles are coming soon. Save your favourite collections to your wishlist."}
            </p>
            {groups.length ? (
              <Collections items={groups} />
            ) : (
              <p className="mt-6">
                No collections found.{" "}
                <Link className="underline" to="/inquiry">
                  Ask about a style
                </Link>
              </p>
            )}
            {term && (
              <Link className="btn mt-6" to="/shop">
                View all collections
              </Link>
            )}
          </>
        )}
      </section>
    );
  const department = q.get("department") || "",
    size = q.get("size"),
    cup = q.get("cup"),
    colour = q.get("colour"),
    available = q.get("stock") === "yes";
  const reelsOnly = department === reelCollection;
  const scoped = products.filter(
    (p) =>
      (!filter || p.category_id === cat?.id) &&
      inGroup(categories, department, p),
  );
  const filters = dimensions(scoped.flatMap((p) => p.sizes || [])).fields;
  const selections = new Map();
  const sale = q.get("sale") === "yes",
    budget = Number(q.get("max")) || 0;
  const rows = scoped.filter((p) => {
    if (
      (available && !p.in_stock) ||
      (sale && !(p.sale_price != null && p.sale_price < p.price)) ||
      (budget > 0 && price(p) > budget)
    )
      return false;
    const match = findSelection(p, categories, term, {
      size,
      cup,
      colour,
      available,
    });
    if (match) selections.set(p.id, match);
    return !!match;
  });
  const filterCount = [
    filter,
    size,
    cup,
    colour,
    available,
    budget,
    sale,
  ].filter(Boolean).length;
  if (sort)
    rows.sort((a, b) => (price(a) - price(b)) * (sort === "low" ? 1 : -1));
  const cover = Object.hasOwn(categoryImages, filter)
    ? categoryImages[filter]
    : reelsOnly
      ? "collection-lingerie.jpg"
      : "edit-" +
        Math.max(0, Object.keys(departments).indexOf(department)) +
        ".jpg";
  const limit = 12,
    pages = Math.ceil(rows.length / limit),
    page = Math.max(1, Math.min(pages, parseInt(q.get("page")) || 1));
  return (
    <section className={"wrap catalogue" + (large ? " largeCards" : "")}>
      <Meta title={cat?.name || department || "Shop all"} />
      <div
        className="catalogueHead"
        style={{
          "--collection-art":
            'url("' + assetHero.replace("rose.jpg", cover) + '")',
        }}
      >
        <div className="catalogueIntro">
          <span className="detailLabel">AA Garments / Collections</span>
          <div className="row">
            <h1>
              {term
                ? "Search results"
                : reelsOnly
                  ? reelCollection
                  : cat?.name || department || (sale ? "Sale" : "Shop all")}
            </h1>
            {cat && <Favorite item={cat} category />}
          </div>
          <span className="mobileResults" aria-live="polite">
            {rows.length} {rows.length === 1 ? "style" : "styles"}
          </span>
        </div>
        <form
          className="shopSearch"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update("q", e.currentTarget.elements.query.value.trim());
          }}
        >
          <input
            key={term}
            name="query"
            type="search"
            defaultValue={term}
            aria-label="Search this collection"
            placeholder="Style, size or colour"
          />
          <button aria-label="Find styles">
            <Icon name="search" />
          </button>
        </form>
      </div>
      <div className="catalogueTools">
        <DepartmentLinks
          active={cat && !reelsOnly ? null : department}
          onChange={(value) => update("department", value)}
        />
        <div className="shopActions">
          <button
            className="filterToggle"
            aria-expanded={expanded}
            aria-controls="options"
            onClick={() => toggle(!expanded)}
          >
            <Icon name="sliders" />
            Filters
            {filterCount > 0 && " (" + filterCount + ")"}
          </button>
          <span className="resultCount" aria-live="polite">
            {rows.length} {rows.length === 1 ? "style" : "styles"}
          </span>
          <select
            aria-label="Sort"
            value={sort || ""}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option value="">Newest</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>

          <div className="density" role="group" aria-label="Photo size">
            {["grid", "expand"].map((icon, i) => (
              <button
                key={icon}
                title={i ? "Large photos" : "Compact grid"}
                aria-label={i ? "Large photos" : "Compact grid"}
                aria-pressed={large === Boolean(i)}
                onClick={() => update("view", i ? "large" : "")}
              >
                <Icon name={icon} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div id="options" hidden={!expanded}>
        <div className="row filters">
          <select
            aria-label="Category"
            value={filter || ""}
            onChange={(e) => update("category", e.target.value)}
          >
            <option value="">All categories</option>
            {categories
              .filter(
                (c) =>
                  !reelsOnly ||
                  products.some((p) => p.reel && p.category_id === c.id),
              )
              .map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
          </select>
          {filters.map((f) => (
            <select
              key={f.key}
              aria-label={f.label}
              value={q.get(f.key) || ""}
              onChange={(e) => update(f.key, e.target.value)}
            >
              <option value="">
                {f.key === "colour"
                  ? "All colours"
                  : f.key === "cup"
                    ? "All cups"
                    : f.label === "Band size"
                      ? "All bands"
                      : "All sizes"}
              </option>
              {f.values.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          ))}
          <select
            aria-label="Maximum price"
            value={budget}
            onChange={(e) =>
              update("max", e.target.value === "0" ? "" : e.target.value)
            }
          >
            <option value="0">Any price</option>
            {[1500, 2000, 3000, 4000, 5000].map((v) => (
              <option key={v} value={v}>
                Up to {money(v)}
              </option>
            ))}
          </select>
          <label className="availability">
            <input
              type="checkbox"
              checked={sale}
              onChange={(e) => update("sale", e.target.checked ? "yes" : "")}
            />
            On sale
          </label>
          <label className="availability">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => update("stock", e.target.checked ? "yes" : "")}
            />{" "}
            In stock
          </label>
          <button className="btn" onClick={() => toggle(false)}>
            Show {rows.length} {rows.length === 1 ? "style" : "styles"}
          </button>
        </div>
      </div>
      <div className="applied">
        {[
          ["q", term],
          ["category", cat?.name],
          ["size", size && "Size " + size],
          ["cup", cup && "Cup " + cup],
          ["colour", colour],
          ["max", budget > 0 && "Up to " + money(budget)],
          ["sale", sale && "On sale"],
          ["stock", available && "In stock"],
        ].map(([key, label]) =>
          label ? (
            <button
              key={key}
              aria-label={"Remove " + label}
              onClick={() => update(key, "")}
            >
              {label}
              <Icon name="close" />
            </button>
          ) : null,
        )}
        {(filterCount > 0 || term) && (
          <Link
            to={
              department
                ? "/shop?department=" + encodeURIComponent(department)
                : "/shop"
            }
          >
            Clear filters
          </Link>
        )}
      </div>
      {reelsOnly && (
        <p className="reelNote">
          Sample images and prices. Open a style to see the original Instagram
          reel.
        </p>
      )}
      <Cards
        selections={selections}
        rows={rows.slice((page - 1) * limit, page * limit)}
      />
      {pages > 1 && (
        <div className="row mt-6 pageSteps">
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
function Qty({ n, set, item = "item", max = 99 }) {
  return (
    <div className="qty">
      <button
        aria-label={"Decrease quantity for " + item}
        disabled={n <= 1}
        onClick={() => set(n - 1)}
      >
        −
      </button>
      <span aria-live="polite">{n}</span>
      <button
        aria-label={"Increase quantity for " + item}
        disabled={n >= max}
        onClick={() => set(n + 1)}
      >
        +
      </button>
    </div>
  );
}
function Gallery({ p, i, show, dialog }) {
  const move = (step) => show((i + step + p.images.length) % p.images.length);
  if (!p.images.length)
    return (
      <div>
        <Photo p={p} />
      </div>
    );
  return (
    <div className="gallery">
      <button
        className="enlarge"
        aria-label="Enlarge product photo"
        onClick={() => dialog.current.showModal()}
      >
        <Photo p={p} i={i} />
        <Icon name="zoom" />
      </button>
      {p.images.length > 1 &&
        p.images.map((src, j) => (
          <button
            key={src + j}
            className={"thumb " + (i === j ? "chosen" : "")}
            aria-pressed={i === j}
            aria-label={
              p.photoColours[j]
                ? "Select " + p.photoColours[j]
                : "View photo " + (j + 1)
            }
            onClick={() => show(j)}
          >
            <Photo p={p} i={j} />
          </button>
        ))}
      <dialog
        className="viewer"
        ref={dialog}
        aria-label={p.name}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <button
          className="exitViewer"
          aria-label="Close photo"
          onClick={() => dialog.current.close()}
        >
          ×
        </button>
        <img loading="lazy" src={asset(p.images[i])} alt={photoAlt(p, i)} />
        {p.images.length > 1 && (
          <div className="viewerControls">
            <button aria-label="Previous photo" onClick={() => move(-1)}>
              <Icon name="arrow" />
            </button>
            <span aria-live="polite">
              {i + 1} / {p.images.length}
            </span>
            <button aria-label="Next photo" onClick={() => move(1)}>
              <Icon name="arrow" />
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
function Swatch({ name }) {
  return (
    <span
      aria-hidden="true"
      className="swatch"
      style={{ backgroundColor: palette[name.toLowerCase()] || name }}
    />
  );
}
function Colours({ p }) {
  const colours = unique(p.sizes.map((s) => variant(s).colour));
  return colours.length ? (
    <div className="cardColours" aria-label={colours.join(", ")}>
      {colours.slice(0, 5).map((name) => (
        <Swatch key={name} name={name} />
      ))}
      <small>
        {colours.length} {colours.length === 1 ? "colour" : "colours"}
      </small>
    </div>
  ) : null;
}
function BagReceipt({ p, size, n, dismiss }) {
  const { cart, products, settings } = useShop();
  const ref = useRef(null);
  const { subtotal } = quote(cart, { products, settings });
  const count = cart.reduce((sum, x) => sum + x.qty, 0);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="receipt"
      aria-label="Added to cart"
      onCancel={dismiss}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div>
        <div className="row">
          <h2>
            <Icon name="check" />
            Added to cart
          </h2>
          <button aria-label="Close confirmation" onClick={dismiss}>
            <Icon name="close" />
          </button>
        </div>
        <div className="receiptItem">
          <Photo p={withColour(p, variant(size).colour)} />
          <div>
            <strong>{p.name}</strong>
            <p>{size}</p>
            <small>Qty {n}</small>
          </div>
          <strong>{money(n * price(p))}</strong>
        </div>
        <div className="row">
          <span>
            Subtotal ({count} {count === 1 ? "item" : "items"})
          </span>
          <strong>{money(subtotal)}</strong>
        </div>
        <Link className="btn w-full mt-5" to="/cart">
          View cart
        </Link>
        <button className="w-full" onClick={dismiss}>
          Continue shopping
        </button>
      </div>
    </dialog>
  );
}
function Product({ quick, initial, editing, close }) {
  const { slug } = useParams(),
    { products, categories, cart, save, settings } = useShop(),
    nav = useNavigate();
  const p = quick
    ? products.find((p) => p.id === quick.id)
    : products.find((p) => p.slug === slug);
  const sizesRef = useRef(null);
  const viewer = useRef(null);
  const [viewedPhoto, viewPhoto] = useState(null);
  const route = useLocation();
  const [selected, setSelected] = useState(() => {
      const requested = editing
        ? variant(editing.size)
        : quick
          ? initial
          : route.state;
      const choice = Object.fromEntries(
        ["size", "cup", "colour"]
          .filter((k) => requested?.[k])
          .map((k) => [k, requested[k]]),
      );
      const defaults = Object.fromEntries(
        dimensions(p?.sizes || [])
          .fields.filter((f) => f.values.length === 1)
          .map((f) => [f.key, f.values[0]]),
      );
      return p?.sizes.some((v) => {
        const row = variant(v);
        return Object.keys(choice).every((k) => choice[k] === row[k]);
      })
        ? { ...defaults, ...choice }
        : defaults;
    }),
    [n, N] = useState(editing?.qty || 1),
    [msg, M] = useState("");
  if (!p) return <Missing />;
  const reel = p.colourReels?.[selected.colour] || p.reel;
  const category = categories.find((c) => c.id === p.category_id);
  const related = quick
    ? []
    : products
        .filter((other) => other.id !== p.id && other.in_stock)
        .sort(
          (a, b) =>
            Number(b.category_id === p.category_id) -
            Number(a.category_id === p.category_id),
        )
        .slice(0, 4);
  const { rows, fields } = dimensions(p.sizes);
  const activePhoto =
    viewedPhoto !== null && p.images[viewedPhoto]
      ? viewedPhoto
      : photoIndex(p, selected.colour);
  const showingFallback =
    selected.colour &&
    p.photoColours.some(Boolean) &&
    !p.photoColours.includes(selected.colour);
  const size = rows.find((row) =>
    fields.every((f) => selected[f.key] === row[f.key]),
  )?.value;
  const item = cart.find((x) => x.product_id === p.id && x.size === size);
  const available = size ? stockFor(p, size) : 99;
  const max = Math.max(
    0,
    available - (item && item !== editing ? item.qty : 0),
  );
  const overLimit = n > max;
  function pick(field, value) {
    const next = { ...selected, [field.key]: value };
    // Keep earlier choices and clear later ones only if the combination is unavailable.
    if (
      !rows.some(
        (row) =>
          stockFor(p, row.value) > 0 &&
          Object.keys(next).every((k) => row[k] === next[k]),
      )
    ) {
      for (const later of fields.slice(fields.indexOf(field) + 1))
        if (later.values.length > 1) delete next[later.key];
    }
    if (
      field.key === "colour" ||
      next.colour !== selected.colour ||
      p.photoColours[viewedPhoto]
    )
      viewPhoto(null);
    setSelected(next);
    M("");
  }
  function showPhoto(index) {
    const colour = p.photoColours[index];
    const field = fields.find((f) => f.key === "colour");
    if (!colour || !field) {
      viewPhoto(index);
      return;
    }
    const available = rows.some(
      (row) =>
        stockFor(p, row.value) > 0 &&
        row.colour === colour &&
        (!selected.size || row.size === selected.size) &&
        (!selected.cup || row.cup === selected.cup),
    );
    if (available) pick(field, colour);
    else {
      // Allow browsing a photo without adding an unavailable size/colour pair.
      viewPhoto(index);
      const next = { ...selected };
      delete next.colour;
      setSelected(next);
      M(
        colour + " is unavailable in this size. Choose another size or colour.",
      );
    }
  }
  function add(go) {
    if (!size) {
      const field = fields.find((f) => !selected[f.key]);
      sizesRef.current
        ?.querySelector(
          '[data-option="' + field?.key + '"] button:not(:disabled)',
        )
        ?.focus();
      return M(
        field
          ? "Please choose a " + field.label.toLowerCase() + "."
          : "Choose an available combination.",
      );
    }
    if (overLimit) return M("Choose an available quantity.");
    if (editing) {
      if (!cart.includes(editing))
        return M("Your cart changed. Close this window and try again.");
      save(
        item && item !== editing
          ? cart
              .filter((x) => x !== editing)
              .map((x) => (x === item ? { ...x, qty: x.qty + n } : x))
          : cart.map((x) => (x === editing ? { ...x, qty: n, size } : x)),
      );
      close();
      return;
    }
    save(
      item
        ? cart.map((x) => (x === item ? { ...x, qty: x.qty + n } : x))
        : [...cart, { product_id: p.id, size, qty: n }],
    );
    if (go) nav("/checkout");
    else M("Added to cart.");
  }
  return (
    <>
      {msg === "Added to cart." && (
        <BagReceipt
          p={p}
          size={size}
          n={n}
          dismiss={() => {
            M("");
            if (quick) close();
          }}
        />
      )}
      {!quick && (
        <nav aria-label="Breadcrumb" className="wrap crumbs">
          <Link to="/">Home</Link>
          <Link to="/shop">Shop</Link>
          {category && <Link to={shop(category)}>{category.name}</Link>}
          <span aria-current="page">{p.name}</span>
        </nav>
      )}
      <section className="wrap detail">
        {!quick && (
          <>
            <Meta title={p.name} desc={p.description} />
            <Helmet>
              <meta property="og:title" content={p.name + " | AA Garments"} />
              <meta property="og:type" content="product" />
              <meta
                property="og:description"
                content={p.description || p.name}
              />
              <meta property="og:url" content={location.href.split("?")[0]} />
              {p.images[0] && (
                <meta
                  property="og:image"
                  content={new URL(asset(p.images[0]), location.href).href}
                />
              )}
            </Helmet>
          </>
        )}
        {quick ? (
          <Photo p={withColour(p, selected.colour)} />
        ) : (
          <Gallery p={p} i={activePhoto} show={showPhoto} dialog={viewer} />
        )}
        <div>
          {editing ? (
            <span className="detailLabel">Edit cart item</span>
          ) : quick ? (
            <Link className="fullStyle" to={path(p)} state={selected}>
              View full details <Icon name="diagonal" />
            </Link>
          ) : (
            <span className="detailLabel">
              {category?.name || "AA Garments"}
            </span>
          )}
          <div className="row">
            {quick ? <h2>{p.name}</h2> : <h1>{p.name}</h1>}
            <Favorite item={p} />
          </div>
          <Price p={p} />
          {reel && (
            <div className="reelInfo">
              <a
                href={instagram + "reel/" + reel + "/"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="play" /> Watch on Instagram <Icon name="diagonal" />
              </a>
              <small>
                {p.styleCode && "Style " + p.styleCode + " · "}Sample image and
                price
              </small>
            </div>
          )}
          {!quick && (
            <p className="styleDescription whitespace-pre-line">
              {p.description}
            </p>
          )}
          {p.in_stock && p.sizes?.length ? (
            <>
              <FitGuide
                bra={fields.some((f) => f.key === "cup")}
                to={"/inquiry?style=" + encodeURIComponent(p.slug)}
              />
              <div ref={sizesRef} className="variants">
                {fields.map((f, index) => (
                  <fieldset key={f.key} data-option={f.key}>
                    <legend>
                      <span className="stepNumber" aria-hidden="true">
                        {index + 1}
                      </span>
                      {f.label} <span>{selected[f.key]}</span>
                    </legend>
                    <div>
                      {f.values.map((value) => {
                        const photo =
                          f.key === "colour"
                            ? p.photoColours.indexOf(value)
                            : -1;
                        const matching = rows.filter(
                          (row) =>
                            row[f.key] === value &&
                            fields
                              .slice(0, index)
                              .every(
                                (prev) =>
                                  !selected[prev.key] ||
                                  selected[prev.key] === row[prev.key],
                              ),
                        );
                        const possible = matching.some(
                          (row) => stockFor(p, row.value) > 0,
                        );
                        const soldOut = matching.length > 0 && !possible;
                        return (
                          <button
                            type="button"
                            disabled={!possible}
                            data-sold-out={soldOut || undefined}
                            key={value}
                            className={
                              f.key === "colour" ? "colourOption" : "size"
                            }
                            aria-pressed={selected[f.key] === value}
                            aria-label={soldOut ? value + " · Sold out" : value}
                            onClick={() => pick(f, value)}
                          >
                            {photo >= 0 ? (
                              <img
                                className="variantPhoto"
                                loading="lazy"
                                alt=""
                                src={asset(p.images[photo])}
                              />
                            ) : (
                              f.key === "colour" && <Swatch name={value} />
                            )}
                            {value}
                            {soldOut && <small>Sold out</small>}
                          </button>
                        );
                      })}
                    </div>
                    {f.key === "colour" && showingFallback && (
                      <small className="fallbackNote" role="status">
                        No separate photo for {selected.colour}. Showing a
                        product photo.
                      </small>
                    )}
                  </fieldset>
                ))}
              </div>
              {!quick &&
                selected.colour &&
                p.photoColours.includes(selected.colour) && (
                  <button
                    type="button"
                    className="showSelectedPhoto"
                    onClick={() => {
                      viewPhoto(null);
                      viewer.current?.showModal();
                    }}
                  >
                    <img
                      alt=""
                      src={asset(p.images[photoIndex(p, selected.colour)])}
                    />
                    <span>View {selected.colour} photo</span>
                    <Icon name="zoom" />
                  </button>
                )}
              {size && (
                <p className="picked" role="status">
                  Selected <strong>{size}</strong>
                  {!available ? (
                    " · Sold out"
                  ) : max === 0 ? (
                    <>
                      {" "}
                      · Cart limit reached.{" "}
                      <Link to="/cart" className="underline" onClick={close}>
                        View cart
                      </Link>
                    </>
                  ) : overLimit ? (
                    <>
                      {" "}
                      · Only {max} available.{" "}
                      <button className="underline" onClick={() => N(max)}>
                        Use {max}
                      </button>
                    </>
                  ) : p.variant_stock && max <= 5 ? (
                    " · " + max + " available"
                  ) : null}
                </p>
              )}
              <div className="purchaseRow">
                <Qty n={n} set={N} max={max} />
                <button
                  className="btn"
                  disabled={overLimit}
                  onClick={() => add(false)}
                >
                  <Icon name={editing ? "check" : "bag"} />
                  {editing ? "Save changes" : "Add to cart"}
                </button>
              </div>
              {!editing && (
                <button
                  className="btn outlineBtn w-full mt-3 buyNow"
                  disabled={overLimit}
                  onClick={() => add(true)}
                >
                  Buy now
                </button>
              )}
              {msg && msg !== "Added to cart." && (
                <p role="alert" className="my-3">
                  {msg}
                </p>
              )}
            </>
          ) : (
            <p>Sold out</p>
          )}
          {quick ? null : whatsapp(settings, p) ? (
            <a className="underline" href={whatsapp(settings, p)}>
              Ask on WhatsApp
            </a>
          ) : (
            <Link
              className="underline"
              to={"/inquiry?style=" + encodeURIComponent(p.slug)}
            >
              Ask about this style
            </Link>
          )}
        </div>
      </section>
      {!!related.length && (
        <section className="wrap pairings">
          <div className="row">
            <h2>
              You may also <em>like</em>
            </h2>
            <Link className="allLink" to="/shop">
              Shop all <Icon name="arrow" />
            </Link>
          </div>
          <Cards rows={related} />
        </section>
      )}
    </>
  );
}
function Cart() {
  const [editing, edit] = useState(null);
  const [removed, remember] = useState(null);
  const { cart, products, save, settings, refresh, busy } = useShop();
  const {
    items: lines,
    subtotal,
    fee,
    total,
  } = quote(cart, { products, settings });
  const items = lines.map((x) => ({
    x: cart.find((c) => c.product_id === x.product_id && c.size === x.size),
    p: products.find((p) => p.id === x.product_id),
    ok: x.ok,
    amount: x.amount,
  }));
  const threshold = Number(settings.free_delivery_above);
  const ready = items.every((i) => i.ok) && items.length <= 40 && fee != null;
  const same =
    removed &&
    cart.find(
      (c) => c.product_id === removed.x.product_id && c.size === removed.x.size,
    );
  const canRestore =
    removed &&
    (same?.qty || 0) + removed.x.qty <=
      stockFor(
        products.find((p) => p.id === removed.x.product_id),
        removed.x.size,
      );
  return (
    <section
      className={"wrap max-w-3xl" + (!items.length ? " center" : " cartPage")}
    >
      <Meta title="Your cart" />
      {removed && (
        <div className="restoreItem">
          <span role="status">
            {removed.name} · {removed.x.size} removed.
            {!canRestore && " This quantity is no longer available."}
          </span>
          <button
            disabled={!canRestore}
            onClick={() => {
              if (same) {
                save(
                  cart.map((c) =>
                    c === same ? { ...c, qty: c.qty + removed.x.qty } : c,
                  ),
                );
              } else {
                const next = [...cart];
                next.splice(removed.index, 0, removed.x);
                save(next);
              }
              remember(null);
            }}
          >
            Undo
          </button>
          <button
            aria-label="Dismiss removal message"
            onClick={() => remember(null)}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      {editing && (
        <QuickShop
          item={editing.p}
          editing={editing.x}
          close={() => edit(null)}
        />
      )}
      {items.length > 0 && (
        <>
          <OrderSteps step={0} />
          <h1>Your cart</h1>
        </>
      )}
      {!items.length ? (
        <div className="emptyBag">
          <Icon name="bag" />
          <h1>Your bag is empty</h1>
          <p>
            Browse the collections or revisit your{" "}
            <Link className="underline" to="/saved">
              wishlist
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <div className="bagLayout">
            <div>
              <div className="bagTitle">
                <strong>
                  {cart.reduce((sum, x) => sum + x.qty, 0)} in your bag
                </strong>
                <button onClick={refresh} disabled={busy}>
                  {busy ? "Checking…" : "Refresh prices and stock"}
                </button>
              </div>
              {items.map(({ x, p, ok, amount }) => (
                <div
                  className="line"
                  key={JSON.stringify([x.product_id, x.size])}
                >
                  <Photo p={withColour(p, variant(x.size).colour)} />
                  <div>
                    {p ? (
                      <Link to={path(p)} state={variant(x.size)}>
                        {p.name}
                      </Link>
                    ) : (
                      "Product unavailable"
                    )}{" "}
                    <span className="bagVariant">{x.size}</span>
                    {p?.in_stock && p.sizes.length > 0 && (
                      <button
                        className="editLine"
                        onClick={() => edit({ p, x })}
                      >
                        Edit size or colour
                      </button>
                    )}
                    {ok ? (
                      <>
                        <Price p={p} />
                        <Qty
                          max={stockFor(p, x.size)}
                          item={p.name + ", " + x.size}
                          n={x.qty}
                          set={(qty) =>
                            save(cart.map((a) => (a === x ? { ...x, qty } : a)))
                          }
                        />
                      </>
                    ) : stockFor(p, x.size) > 0 ? (
                      <p role="alert">
                        Only {stockFor(p, x.size)} available.{" "}
                        <button
                          className="underline"
                          onClick={() =>
                            save(
                              cart.map((a) =>
                                a === x
                                  ? { ...a, qty: stockFor(p, x.size) }
                                  : a,
                              ),
                            )
                          }
                        >
                          Use {stockFor(p, x.size)}
                        </button>
                      </p>
                    ) : (
                      <p role="alert">
                        {p?.sizes?.includes(x.size)
                          ? "Sold out."
                          : "This option is unavailable."}{" "}
                        Change it or remove the item.
                      </p>
                    )}
                  </div>
                  <div>
                    {ok && money(amount)}
                    <button
                      aria-label={
                        "Remove " +
                        (p?.name || "unavailable item") +
                        ", " +
                        x.size
                      }
                      className="block underline"
                      onClick={() => {
                        remember({
                          x,
                          index: cart.indexOf(x),
                          name: p?.name || "Item",
                        });
                        save(cart.filter((a) => a !== x));
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <aside className="bagTotals">
              <h2>Order summary</h2>
              <div aria-live="polite" aria-atomic="true">
                <div className="row">
                  <span>Subtotal</span>
                  {money(subtotal)}
                </div>
                {ready && (
                  <>
                    <div className="row">
                      <span>Delivery</span>
                      {fee === 0 ? "Free" : money(fee)}
                    </div>
                    <div className="row payable">
                      <strong>Total</strong>
                      <strong>{money(total)}</strong>
                    </div>
                    {threshold > 0 && Number(settings.delivery_fee) > 0 && (
                      <div className="deliveryMeter">
                        <progress
                          aria-label="Free delivery progress"
                          max={threshold}
                          value={Math.min(subtotal, threshold)}
                        />
                        {fee === 0
                          ? "Your order qualifies for free delivery."
                          : money(threshold - subtotal) +
                            " more for free delivery."}
                      </div>
                    )}
                  </>
                )}
              </div>
              {ready ? (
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
              )}
              <Link className="btn outlineBtn" to="/shop">
                Continue shopping
              </Link>
            </aside>
          </div>
        </>
      )}
      {!items.length && (
        <Link className="btn mt-6" to="/shop">
          Continue shopping
        </Link>
      )}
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
  Saved,
  Shop,
  Cart,
  Product,
  Missing,
  Icon,
  shop,
  useShop,
  Meta,
  Photo,
  CategoryPhoto,
};
