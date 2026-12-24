import StockFields from "./StockFields";
import { defaultLowStock, stockChanges } from "../lib/stock";
import { useInventory } from "./StockAlerts";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { Icon } from "../Store";
import { money, localPreview } from "../lib/catalog";
import { productPhotos } from "../lib/productPhotos";
import { unique, variant } from "../lib/variants";
import { Input, useAction, useData } from "./common";
import { prices, slug, categories, getProduct, saveRecord } from "./inventory";
import {
  ListingOptions,
  PriceFields,
  SizeFields,
  readOptions,
  availableOptions,
} from "./ProductFields";
import { Photos, savePhotos, photoSrc } from "./Photos";

function useExitWarning(changed) {
  useEffect(() => {
    if (!changed) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    function leave(e) {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const link = e.target.closest("a[href], .adminActions .signOut");
      if (!link || link.target === "_blank") return;
      if (!confirm("Leave without saving your changes?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    document.addEventListener("click", leave, true);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("click", leave, true);
      window.removeEventListener("beforeunload", warn);
    };
  }, [changed]);
}
const steps = ["Details", "Sizes & colours", "Photos", "Stock & visibility"];
function jump(index) {
  const el = document.getElementById("step-" + index);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "start" });
}
function Section({ index, children }) {
  return (
    <section
      className="panel productStep"
      aria-labelledby={"title-" + index}
      id={"step-" + index}
      tabIndex={-1}
    >
      <h2 id={"title-" + index}>
        <span>{index + 1}</span>
        {steps[index]}
      </h2>
      {children}
    </section>
  );
}
function CategoryPicker({ cats, category, change, added }) {
  const [newName, setName] = useState("");
  const [open, display] = useState(!cats.length);
  const { busy, message, run } = useAction();
  function add() {
    run(async () => {
      const name = newName.trim();
      const row = {
        name,
        slug: slug(name),
        sort_order: Math.max(0, ...cats.map((c) => c.sort_order)) + 1,
      };
      if (!row.slug)
        throw Error("Use English letters or numbers in the category name.");
      const { id } = await saveRecord("categories", null, row);
      added({ ...row, id });
      setName("");
      display(false);
    });
  }
  return (
    <>
      <div className="chooseCategory">
        <label>
          Category
          <select
            required
            name="category"
            value={category}
            onChange={(e) => change(e.target.value)}
          >
            <option value="">Choose a category</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => display(!open)}
          aria-expanded={open}
        >
          {open ? "Cancel" : "+ New category"}
        </button>
      </div>
      {open && (
        <div className="inlineCategory">
          <Input
            title="New category name"
            value={newName}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <small>Saving a category adds it to the store straight away.</small>
          <button
            type="button"
            disabled={busy || !newName.trim()}
            onClick={add}
          >
            Save category
          </button>
          {message}
        </div>
      )}
    </>
  );
}
function ListingPreview({ draft, photos, category, values, colours }) {
  const [index, setIndex] = useState(0);
  const photo = photos[index] || photos[0];
  const regular = Number(draft.price),
    sale = Number(draft.sale_price);
  const discounted = sale > 0 && sale < regular;
  return (
    <aside className="listingPreview panel">
      <h2>Shop preview</h2>
      {photo ? (
        <img
          className="previewCover"
          src={photoSrc(photo)}
          alt="Product preview"
        />
      ) : (
        <button
          type="button"
          className="placeholderCover"
          onClick={() => jump(2)}
        >
          <Icon name="plus" />
          Add a cover photo
        </button>
      )}
      {photos.length > 1 && (
        <div className="miniPhotos">
          {photos.map((item, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={item === photo}
              aria-label={
                item.colour && colours.includes(item.colour)
                  ? "Preview " + item.colour
                  : "Preview photo " + (i + 1)
              }
              onClick={() => setIndex(i)}
            >
              <img src={photoSrc(item)} alt="" />
            </button>
          ))}
        </div>
      )}
      {photo?.colour && colours.includes(photo.colour) && (
        <div className="previewShade" aria-live="polite">
          {photo.colour} photo
        </div>
      )}
      <small>{category?.name || "Choose a category"}</small>
      <strong>{draft.name.trim() || "Product name"}</strong>
      {regular > 0 && (
        <div className="previewPrice">
          {money(discounted ? sale : regular)}{" "}
          {discounted && <del>{money(regular)}</del>}
        </div>
      )}
      <div className="previewStatus">
        <span>{draft.is_active ? "Visible" : "Hidden"}</span>
        <span>{draft.in_stock ? "In stock" : "Sold out"}</span>
      </div>
      {values.length ? (
        <details>
          <summary>
            {values.length} buying {values.length === 1 ? "option" : "options"}
          </summary>
          <div>
            {values.map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
        </details>
      ) : (
        <small>Choose sizes to see buying options.</small>
      )}
    </aside>
  );
}
function Edit({ p, cats: initial }) {
  const [cats, setCats] = useState(initial);
  const [draft, setDraft] = useState({
    name: p.name || "",
    slug: p.slug || "",
    category_id: p.category_id ?? "",
    description: p.description || "",
    price: p.price ?? "",
    sale_price: p.sale_price ?? "",
    is_active: !!p.is_active,
    in_stock: p.in_stock ?? true,
  });
  const [counts, setCounts] = useState(p.variant_stock ?? null);
  const [threshold, setThreshold] = useState(
    p.low_stock_threshold ?? defaultLowStock,
  );
  const { reload } = useInventory();
  const [manual, setManual] = useState(!!p.id);
  const [options, changeOptions] = useState(() => readOptions(p.sizes));
  const [photos, setPhotos] = useState(() => productPhotos(p));
  const [dirty, changed] = useState(false);
  const [progress, working] = useState("");
  const { busy, run, message, clearMessage } = useAction();
  const form = useRef(null);
  const nav = useNavigate(),
    loc = useLocation();
  const back = "/admin/products" + loc.search;
  useEffect(() => {
    const target = loc.state?.stockOption;
    if (!target) return;
    const input = Array.from(
      form.current.querySelectorAll("[data-stock-option]"),
    ).find((el) => el.dataset.stockOption === target);
    if (input) {
      input.scrollIntoView({ block: "center" });
      input.focus({ preventScroll: true });
    } else jump(3);
  }, [loc.key]);
  const values = availableOptions(options);
  const listing =
    counts === null
      ? draft
      : { ...draft, in_stock: values.some((v) => Number(counts[v]) > 0) };
  const activeColours = unique(values.map((v) => variant(v).colour));
  const colours =
    values.length || options.mode === "custom"
      ? activeColours
      : options.colours;
  const category = cats.find((c) => c.id === draft.category_id);
  useExitWarning(dirty || !!progress);
  function patch(update) {
    clearMessage();
    setDraft((prev) => ({ ...prev, ...update }));
    changed(true);
  }
  function chooseCategory(c) {
    patch({ category_id: c?.id ?? "" });
    if (
      !options.standard.length &&
      !options.bands.length &&
      !options.cups.length &&
      options.mode !== "custom"
    )
      changeOptions({
        ...options,
        mode: c?.slug === "bras" ? "bra" : "standard",
      });
  }
  function save(e) {
    e.preventDefault();
    const extra = form.current.querySelector("[data-extra]");
    if (extra) {
      extra.focus();
      return run(() => {
        throw Error("Add the extra choice or clear the box before saving.");
      });
    }
    run(async () => {
      if (!draft.name.trim() || !draft.slug) {
        jump(0);
        throw Error("Enter a product name and check its link.");
      }
      let pricing;
      try {
        pricing = prices(draft.price, draft.sale_price);
      } catch (error) {
        form.current.elements.sale_price.focus();
        throw error;
      }
      if (!values.length || values.some((v) => v.length > 60)) {
        jump(1);
        throw Error(
          !values.length
            ? options.mode === "bra"
              ? "Select a band and a cup, and keep at least one combination available."
              : "Choose at least one available size."
            : "Shorten the size or colour name to fit 60 characters together.",
        );
      }
      try {
        const stock = stockChanges(p, counts, values, threshold);
        const images = await savePhotos(photos, activeColours, working);
        working("Saving product…");
        const row = {
          ...draft,
          ...pricing,
          ...stock,
          name: draft.name.trim(),
          description: draft.description.trim(),
          sizes: values,
          images,
        };
        await saveRecord("products", p.id, row, p.stock_version);
        reload();
        const saved =
          row.name +
          (row.is_active
            ? " saved and visible in the shop."
            : " saved as hidden.");
        nav(p.id ? back : "/admin/products", {
          replace: true,
          state: { saved },
        });
      } finally {
        working("");
      }
    });
  }
  function remove() {
    if (
      !confirm(
        "Delete " +
          p.name +
          "? This cannot be undone. Existing order history will be kept.",
      )
    )
      return;
    run(async () => {
      await saveRecord("products", p.id, null);
      reload();
      nav(back, { replace: true, state: { saved: p.name + " deleted." } });
    });
  }
  return (
    <form className="productEditor" onSubmit={save} ref={form}>
      <Link className="back" to={back}>
        ← Products
      </Link>
      <h1>{p.id ? "Edit product" : "Add product"}</h1>
      <div className="stepJumps">
        {steps.map((name, i) => (
          <button key={name} type="button" onClick={() => jump(i)}>
            {name}
          </button>
        ))}
      </div>
      <fieldset disabled={busy || !!progress}>
        <div className="editColumns">
          <div>
            <Section index={0}>
              <Input
                title="Product name"
                name="name"
                required
                maxLength={180}
                placeholder="e.g. Rose satin pyjamas"
                value={draft.name}
                onChange={(e) =>
                  patch({
                    name: e.target.value,
                    ...(!manual ? { slug: slug(e.target.value) } : {}),
                  })
                }
              />
              <CategoryPicker
                cats={cats}
                category={draft.category_id}
                change={(id) => chooseCategory(cats.find((c) => c.id === id))}
                added={(c) => {
                  setCats([...cats, c]);
                  chooseCategory(c);
                }}
              />
              <PriceFields draft={draft} patch={patch} />
              <Input
                title="Description (optional)"
                name="description"
                type="area"
                placeholder="Describe the fabric, fit and what is included."
                value={draft.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
              <details className="urlEdit">
                <summary>Product link · created automatically</summary>
                <small>
                  Changing a published link will stop the old one working.
                </small>
                <Input
                  title="Link name (English letters, numbers and dashes)"
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  onInvalid={(e) => {
                    e.target.closest("details").open = true;
                  }}
                  value={draft.slug}
                  onChange={(e) => {
                    patch({ slug: e.target.value });
                    setManual(!!e.target.value);
                  }}
                />
              </details>
            </Section>
            <Section index={1}>
              <SizeFields
                options={options}
                change={(o) => {
                  clearMessage();
                  changed(true);
                  changeOptions(o);
                }}
                values={values}
              />
            </Section>
            <Section index={2}>
              <Photos
                photos={photos}
                colours={colours}
                chooseColours={() => jump(1)}
                change={(items) => {
                  clearMessage();
                  changed(true);
                  setPhotos(items);
                }}
                working={working}
                busy={busy || !!progress}
              />
            </Section>
            <Section index={3}>
              <StockFields
                key={loc.key}
                initialOption={loc.state?.stockOption}
                values={values}
                counts={counts}
                threshold={threshold}
                onThreshold={(next) => {
                  setThreshold(next);
                  clearMessage();
                  changed(true);
                }}
                saved={p.variant_stock != null}
                change={(next) => {
                  setCounts(next);
                  clearMessage();
                  changed(true);
                }}
              />
              <ListingOptions
                draft={listing}
                patch={patch}
                tracked={counts !== null}
              />
              {!photos.length && draft.is_active && (
                <small className="priceError">
                  This product will appear without a photo.
                </small>
              )}
              {!localPreview && !p.is_active && (
                <small>
                  The first visible product replaces the sample catalogue.
                </small>
              )}
              {p.id && (
                <details className="deleteSection">
                  <summary>Remove product</summary>
                  <small>
                    To keep it for later, turn off Show in shop and save.
                  </small>
                  <button type="button" className="danger" onClick={remove}>
                    Delete product
                  </button>
                </details>
              )}
            </Section>
          </div>
          <ListingPreview
            key={photoSrcKey(photos)}
            photos={photos}
            draft={listing}
            category={category}
            values={values}
            colours={colours}
          />
        </div>
      </fieldset>
      <div className="editorFooter">
        {message}
        <div>
          <small>
            {progress ||
              (dirty
                ? "Unsaved changes"
                : draft.is_active
                  ? "Visible in shop"
                  : "Hidden from shop")}
          </small>
          <Link to={back}>Cancel</Link>
          <button className="primary" disabled={busy || !!progress}>
            {busy ? "Saving…" : "Save product"}
          </button>
        </div>
      </div>
    </form>
  );
}
function photoSrcKey(items) {
  return items[0] ? photoSrc(items[0]) : "";
}
export function ProductForm() {
  const { id } = useParams();
  const { data, waiting } = useData(
    () => Promise.all([getProduct(id), categories()]),
    id,
  );
  return data ? <Edit p={data[0]} cats={data[1]} /> : waiting;
}
