import StockFields from "./StockFields";
import {
  defaultLowStock,
  lowOptions,
  stockChanges,
  stockTotal,
} from "../lib/stock";
import { useInventory, StockSummary } from "./StockAlerts";
import { useEffect, useState, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Icon } from "../Store";
import { localPreview, money, price } from "../lib/catalog";
import { dimensions, palette } from "../lib/variants";
import { Input, useAction, useData } from "./common";
import { categories, image, prices, saveRecord, slug } from "./inventory";
import { PriceFields, ListingOptions } from "./ProductFields";
export { ProductForm } from "./Editor";

function QuickEdit({ product: p, close, done }) {
  const dialog = useRef(null);
  const { busy, run, message, clearMessage } = useAction();
  const [counts, setCounts] = useState(p.variant_stock ?? null);
  const [threshold, setThreshold] = useState(
    p.low_stock_threshold ?? defaultLowStock,
  );
  const [draft, change] = useState({ ...p, sale_price: p.sale_price ?? "" });
  const patch = (values) => change((prev) => ({ ...prev, ...values }));
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  function submit(e) {
    e.preventDefault();
    run(async () => {
      const { is_active, in_stock } = draft;
      await saveRecord(
        "products",
        p.id,
        {
          ...prices(draft.price, draft.sale_price),
          is_active,
          in_stock,
          ...stockChanges(p, counts, p.sizes, threshold),
        },
        p.stock_version,
      );
      done(p.name + " updated.");
    });
  }
  return (
    <dialog
      ref={dialog}
      className="quickEditBox"
      aria-labelledby="quickTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit} onChange={clearMessage}>
        <fieldset disabled={busy}>
          <div className="deskHeading">
            <h2 id="quickTitle">Quick edit</h2>
            <button type="button" aria-label="Close" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <div className="quickItem">
            {p.images[0] && <img src={image(p.images[0])} alt="" />}
            <strong>{p.name}</strong>
          </div>
          <PriceFields draft={draft} patch={patch} />
          <StockFields
            values={p.sizes}
            counts={counts}
            threshold={threshold}
            onThreshold={setThreshold}
            change={setCounts}
            saved={p.variant_stock != null}
          />
          <ListingOptions
            draft={draft}
            patch={patch}
            tracked={counts !== null}
          />
          <div className="quickSave">
            {message}
            <div className="tools">
              <button className="primary">
                {busy ? "Saving…" : "Save changes"}
              </button>
              <button type="button" onClick={close}>
                Cancel
              </button>
            </div>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}

const views = {
  All: () => true,
  Visible: (p) => p.is_active,
  Hidden: (p) => !p.is_active,
  "Low stock": (p) => lowOptions(p).length > 0,
  "Sold out": (p) => !p.in_stock,
  "On sale": (p) => p.sale_price != null && p.sale_price < p.price,
};
function Details({ p }) {
  const { fields } = dimensions(p.sizes);
  const values = (key) => fields.find((f) => f.key === key)?.values || [];
  const sizes = values("size"),
    cups = values("cup"),
    colours = values("colour");
  return (
    <div className="inventoryOptions">
      <span>
        {sizes.length} {cups.length ? "band" : "size"}
        {sizes.length === 1 ? "" : "s"}{" "}
        {cups.length > 0 &&
          " · " + cups.length + (cups.length === 1 ? " cup" : " cups")}
      </span>
      {colours.length > 0 && (
        <div aria-label={colours.join(", ")} title={colours.join(", ")}>
          {colours.slice(0, 4).map((c) => (
            <i
              key={c}
              className="shade"
              style={{ backgroundColor: palette[c.toLowerCase()] }}
            />
          ))}
          {colours.length > 4
            ? "+" + (colours.length - 4)
            : colours.length === 1
              ? colours[0]
              : colours.length + " colours"}
        </div>
      )}
    </div>
  );
}
export function Products() {
  const { data: inventory, waiting, reload } = useInventory();
  const { data: categoriesList, waiting: loadingCategories } =
    useData(categories);
  const [params, update] = useSearchParams();
  const loc = useLocation(),
    nav = useNavigate();
  const [notice, report] = useState(loc.state?.saved || "");
  const [editing, setEditing] = useState(null);
  const all = inventory || [],
    cats = categoriesList || [];
  const term = params.get("find") || "",
    cat = params.get("category") || "",
    scope = Object.hasOwn(views, params.get("status"))
      ? params.get("status")
      : "All";
  const catNames = new Map(cats.map((c) => [c.id, c.name]));
  function filter(key, val) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (val) next.set(key, val);
    else next.delete(key);
    update(next, { replace: true });
    report("");
    if (key === "page") window.scrollTo(0, 0);
  }
  const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = all.filter((p) => {
    if (cat && cat !== p.category_id) return false;
    if (!words.length) return true;
    const haystack = [
      p.name,
      catNames.get(p.category_id),
      p.styleCode,
      ...p.sizes,
    ]
      .join(" ")
      .toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
  const items = matched.filter(views[scope]),
    limit = 12;
  const pages = Math.ceil(items.length / limit);
  const page = Math.max(
    1,
    Math.min(pages, Number.parseInt(params.get("page")) || 1),
  );
  return (
    <>
      <div className="inventoryHeading">
        <div>
          <h1>Products</h1>
          <small>Use Quick edit for prices, stock and visibility.</small>
        </div>
        <Link className="primary" to={"new" + loc.search}>
          <Icon name="plus" />
          Add product
        </Link>
      </div>
      {notice && (
        <p role="status" className="saveNotice">
          {notice}
          <button
            onClick={() => {
              report("");
              nav(loc.pathname + loc.search, { replace: true, state: null });
            }}
          >
            Dismiss
          </button>
        </p>
      )}
      <StockSummary />
      {inventory &&
        all.length > 0 &&
        !localPreview &&
        !all.some((p) => p.is_active) && (
          <p role="status">
            All products are hidden. The first product you show in the shop
            replaces the sample catalogue.
          </p>
        )}
      {editing && (
        <QuickEdit
          product={editing}
          close={() => setEditing(null)}
          done={(text) => {
            reload();
            report(text);
            setEditing(null);
          }}
        />
      )}
      {!inventory || !categoriesList ? (
        !inventory ? (
          waiting
        ) : (
          loadingCategories
        )
      ) : !all.length ? (
        <div className="panel emptyInventory">
          <Icon name="tag" />
          <h2>Add your first product</h2>
          <p>
            {localPreview
              ? "Create a product to practise editing the shop."
              : "Your shop shows sample styles until you publish a product. The first visible product replaces the entire sample catalogue."}
          </p>
          <Link
            to={cats.length ? "new" : "/admin/categories"}
            className="primary"
          >
            {cats.length ? "Add product" : "Create a category"}
          </Link>
        </div>
      ) : (
        <section className="panel inventory" aria-label="Product catalogue">
          <div className="inventoryBar">
            <label>
              <Icon name="search" />
              <input
                type="search"
                aria-label="Find a product"
                placeholder="Name, size or colour"
                value={term}
                onChange={(e) => filter("find", e.target.value)}
              />
            </label>
            <select
              aria-label="Filter by category"
              value={cat}
              onChange={(e) => filter("category", e.target.value)}
            >
              <option value="">All categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="stockViews" role="group" aria-label="Product status">
            {Object.entries(views).map(([key, test]) => (
              <button
                key={key}
                aria-pressed={scope === key}
                onClick={() => filter("status", key === "All" ? "" : key)}
              >
                {key} <span>{matched.filter(test).length}</span>
              </button>
            ))}
          </div>
          {items.length ? (
            <>
              <div className="stockGrid stockLabels" aria-hidden="true">
                <span>Product</span>
                <span>Options</span>
                <span>Price</span>
                <span>Status</span>
                <span>Actions</span>
              </div>
              {items.slice((page - 1) * limit, page * limit).map((p) => {
                const path = p.id + loc.search;
                const low = lowOptions(p).length;
                return (
                  <article key={p.id} className="stockGrid stockItem">
                    <Link className="itemIdentity" to={path}>
                      {p.images[0] ? (
                        <img src={image(p.images[0])} loading="lazy" alt="" />
                      ) : (
                        <span className="missingPhoto">
                          <Icon name="tag" />
                        </span>
                      )}
                      <div>
                        <strong>{p.name}</strong>
                        <small>{catNames.get(p.category_id)}</small>
                      </div>
                    </Link>
                    <Details p={p} />
                    <div className="itemPrice">
                      {money(price(p))}
                      {p.sale_price != null && <del>{money(p.price)}</del>}
                    </div>
                    <div className="stockState">
                      <span
                        className={p.is_active ? "published" : "hiddenItem"}
                      >
                        {p.is_active ? "Visible" : "Hidden"}
                      </span>
                      <small className={p.in_stock ? "" : "sold"}>
                        {!p.in_stock
                          ? "Sold out"
                          : p.variant_stock
                            ? stockTotal(p.variant_stock) + " in stock"
                            : "In stock"}
                      </small>
                      {low > 0 && <small className="lowCount">{low} low</small>}
                    </div>
                    <div className="stockActions">
                      <button
                        onClick={() => setEditing(p)}
                        aria-label={"Quick edit " + p.name}
                      >
                        Quick edit
                      </button>
                      <Link to={path} aria-label={"Edit " + p.name}>
                        Edit
                      </Link>
                    </div>
                  </article>
                );
              })}
              <div className="stockPager">
                <span>
                  {(page - 1) * limit + 1}–
                  {Math.min(page * limit, items.length)} of {items.length}
                </span>
                {pages > 1 && (
                  <>
                    <button
                      disabled={page === 1}
                      onClick={() => filter("page", page - 1)}
                    >
                      Previous
                    </button>
                    <button
                      disabled={page === pages}
                      onClick={() => filter("page", page + 1)}
                    >
                      Next
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="emptyInventory">
              <p>
                {scope === "Low stock" && !term && !cat
                  ? "No low stock alerts right now."
                  : "No products match these filters."}
              </p>
              <button onClick={() => update({}, { replace: true })}>
                Clear filters
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
export function Categories() {
  const { data, waiting, reload } = useData(categories);
  const [edit, E] = useState({});
  const { run, busy, message } = useAction();
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      name = f.get("name").trim();
    run(async () => {
      const values = {
        name,
        slug: f.get("slug").trim() || slug(name),
        sort_order: Number(f.get("sort")),
      };
      if (!values.slug || !name)
        throw Error("Enter a name and a short web address in English.");
      await saveRecord("categories", edit.id, values);
      e.target.reset();
      E({});
      reload();
      return "Category saved.";
    });
  }
  return (
    <>
      <h1>Categories</h1>
      <small>
        Group your products for shoppers. Lower display numbers appear first in
        the menu.
      </small>
      <form key={edit.id || "new"} className="panel" onSubmit={submit}>
        <Input
          title="Category name"
          required
          name="name"
          maxLength={80}
          defaultValue={edit.name}
        />
        <details className="urlEdit">
          <summary>Category link · created automatically</summary>
          <small>Changing this will stop old links working.</small>
          <Input
            title="Web address (optional)"
            name="slug"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            defaultValue={edit.slug}
          />
        </details>
        <Input
          title="Display order"
          name="sort"
          type="number"
          required
          defaultValue={edit.sort_order ?? (data?.length || 0) + 1}
        />
        <div className="tools">
          <button className="primary" disabled={busy}>
            {edit.id ? "Save category" : "Add category"}
          </button>
          {edit.id && (
            <button type="button" onClick={() => E({})}>
              Cancel
            </button>
          )}
        </div>
        {message}
      </form>
      {!data ? (
        waiting
      ) : data.length ? (
        data.map((c) => (
          <div key={c.id} className="panel tools">
            <b>
              {c.sort_order} · {c.name}
            </b>
            <button
              disabled={busy}
              onClick={() => {
                E(c);
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (confirm("Delete " + c.name + "?"))
                  run(async () => {
                    await saveRecord("categories", c.id, null);
                    E({});
                    reload();
                    window.scrollTo(0, 0);
                    return "Deleted.";
                  });
              }}
            >
              Delete
            </button>
          </div>
        ))
      ) : (
        <p>No categories yet.</p>
      )}
    </>
  );
}
