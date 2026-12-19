import { bands, cups, combinations, dimensions, list } from "../lib/variants";
import { useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import { api, read, rows, useAction, useData, Input } from "./common";
import { money, price } from "../lib/catalog";
const pictures = () => api.storage.from("product-images");
const image = (path) => pictures().getPublicUrl(path).data.publicUrl;
const slug = (name) =>
  name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const categories = () => rows("categories", "sort_order", true);
async function compress(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error(
      "Cannot open " + file.name + ". Please use a JPG, PNG or WebP image.",
    );
  });
  try {
    const canvas = document.createElement("canvas");
    let edge = Math.min(1000, Math.max(bitmap.width, bitmap.height));
    while (edge >= 1) {
      const scale = edge / Math.max(bitmap.width, bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.76, 0.65, 0.54]) {
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/webp", quality),
        );
        if (blob?.type !== "image/webp")
          throw Error(
            "This browser cannot create WebP. Try a recent Chrome or Safari version.",
          );
        if (blob.size < 150000) return blob;
      }
      edge = Math.floor(edge * 0.8);
    }
    throw Error("Try a smaller photo.");
  } finally {
    bitmap.close();
  }
}
export function Products() {
  const loc = useLocation();
  const navigate = useNavigate();
  const { data, waiting, reload } = useData(() => rows("products"));
  const [term, T] = useState("");
  const [scope, show] = useState("All");
  const views = {
    All: () => true,
    Visible: (p) => p.is_active,
    Hidden: (p) => !p.is_active,
    "Sold out": (p) => !p.in_stock,
    "On sale": (p) => p.sale_price != null && p.sale_price < p.price,
  };
  const { run, busy, message } = useAction();
  function toggle(p, key) {
    run(async () => {
      await read(
        api
          .from("products")
          .update({ [key]: !p[key] })
          .eq("id", p.id)
          .select("id")
          .single(),
      );
      reload();
      return (
        p.name +
        (key === "is_active"
          ? p.is_active
            ? " hidden from the shop."
            : " visible in the shop."
          : p.in_stock
            ? " marked sold out."
            : " back in stock.")
      );
    });
  }
  const items = data?.filter(
    (p) =>
      views[scope](p) &&
      p.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <>
      <div className="tools">
        <h1>Products</h1>
        <Link className="primary" to="new">
          Add product
        </Link>
      </div>
      {loc.state?.saved && (
        <p role="status" className="saveNotice">
          {loc.state.saved}
          <button
            onClick={() =>
              navigate(loc.pathname, { replace: true, state: null })
            }
          >
            Dismiss
          </button>
        </p>
      )}
      <div className="inventorySearch">
        <Input
          title="Find a product"
          placeholder="Search by name"
          type="search"
          value={term}
          onChange={(e) => T(e.target.value)}
        />
        {data && (
          <div className="tools">
            {Object.entries(views).map(([key, filter]) => (
              <button
                key={key}
                aria-pressed={scope === key}
                onClick={() => show(key)}
              >
                {key} · {data.filter(filter).length}
              </button>
            ))}
          </div>
        )}
      </div>
      {message}
      {!items ? (
        waiting
      ) : !items.length ? (
        <p className="panel">
          {data.length
            ? "No products match this search."
            : "Add your first product to start building your catalogue."}{" "}
          {data.length > 0 && (
            <button
              onClick={() => {
                T("");
                show("All");
              }}
            >
              Clear filters
            </button>
          )}
        </p>
      ) : (
        items.map((p) => (
          <section key={p.id} className="panel productRow">
            {p.images[0] && (
              <img loading="lazy" alt={p.name} src={image(p.images[0])} />
            )}
            <div>
              <strong>{p.name}</strong>
              <small>
                {p.is_active ? "Visible" : "Hidden"} ·{" "}
                {p.in_stock ? "In stock" : "Sold out"}
              </small>
              <small>
                {money(price(p))} · {p.sizes.length}{" "}
                {p.sizes.length === 1 ? "option" : "options"}
              </small>
            </div>
            <div className="tools">
              <Link to={p.id} aria-label={"Edit " + p.name}>
                Edit
              </Link>
              <button
                disabled={busy}
                aria-label={
                  (p.is_active ? "Hide from shop, " : "Show in shop, ") + p.name
                }
                className="inventoryAction"
                onClick={() => toggle(p, "is_active")}
              >
                {p.is_active ? "Hide from shop" : "Show in shop"}
              </button>
              <button
                disabled={busy}
                aria-label={
                  (p.in_stock ? "Mark sold out " : "Restock ") + p.name
                }
                className="inventoryAction"
                onClick={() => toggle(p, "in_stock")}
              >
                {p.in_stock ? "Mark sold out" : "Restock"}
              </button>
            </div>
          </section>
        ))
      )}
    </>
  );
}
export function ProductForm() {
  const { id } = useParams();
  const { data, waiting } = useData(
    async () => ({
      cats: await categories(),
      p:
        id === "new"
          ? {}
          : await read(api.from("products").select("*").eq("id", id).single()),
    }),
    id,
  );
  return (
    <>
      <Link className="back" to="/admin/products">
        ← Products
      </Link>
      {data ? <Edit {...data} /> : waiting}
    </>
  );
}
function optionsFromForm(f) {
  const mode = f.get("sizing");
  const sizes = list(f.get("sizes"));
  const cupSizes = mode === "bra" ? list(f.get("cups")?.toUpperCase()) : [];
  const colours = list(f.get("colours"));
  if (!sizes.length) throw Error("Enter at least one size.");
  if (
    mode === "bra" &&
    (sizes.some((b) => !/^\d{2,3}$/.test(b)) ||
      !cupSizes.length ||
      cupSizes.some((c) => !/^([A-Z]{1,4})$/.test(c)))
  )
    throw Error(
      "Enter numeric bands and letter cups separately, e.g. 32, 34 and A, B, C, DD.",
    );
  if (mode !== "custom" && [...sizes, ...colours].some((x) => x.includes("·")))
    throw Error("Separate options with commas.");
  const values = combinations(sizes, cupSizes, colours);
  if (values.some((v) => v.length > 60))
    throw Error("Keep each size and colour combination under 61 characters.");
  return values;
}
function OptionPicker({
  title,
  name,
  presets,
  initial,
  required = false,
  placeholder,
}) {
  const [text, change] = useState(initial.join(", "));
  const options = list(text);
  const selected = new Set(options.map((x) => x.toLowerCase()));
  const rank = (item) => {
    const index = presets.findIndex(
      (v) => v.toLowerCase() === item.toLowerCase(),
    );
    return index < 0 ? presets.length : index;
  };
  return (
    <div className="optionPicker">
      <fieldset>
        <legend>{title}</legend>
        <div>
          {presets.map((value) => {
            const active = selected.has(value.toLowerCase());
            return (
              <button
                type="button"
                key={value}
                aria-label={value}
                aria-pressed={active}
                onClick={() =>
                  change(
                    (active
                      ? options.filter(
                          (x) => x.toLowerCase() !== value.toLowerCase(),
                        )
                      : [...options, value].sort((a, b) => rank(a) - rank(b))
                    ).join(", "),
                  )
                }
              >
                {value}
              </button>
            );
          })}
        </div>
      </fieldset>
      <input
        aria-label={title}
        name={name}
        placeholder={placeholder}
        required={required}
        value={text}
        onChange={(e) => change(e.target.value)}
      />
    </div>
  );
}
function Sizing({ values, bra }) {
  const { fields } = dimensions(values);
  const options = (key) => fields.find((f) => f.key === key)?.values || [];
  const fits = options("size"),
    cupSizes = options("cup"),
    colours = options("colour");
  const generated = combinations(fits, cupSizes, colours);
  const irregular =
    generated.length !== values.length ||
    generated.some((v) => !values.includes(v));
  const [mode, setMode] = useState(
    irregular
      ? "custom"
      : cupSizes.length || (!values.length && bra)
        ? "bra"
        : "standard",
  );
  return (
    <>
      <label>
        Sizing
        <select
          name="sizing"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="standard">Standard sizes</option>
          <option value="bra">Bra · band and cup</option>
          <option value="custom">Individual combinations</option>
        </select>
      </label>
      <div key={mode}>
        {mode === "custom" ? (
          <>
            <Input
              title="Available combinations"
              name="sizes"
              type="area"
              required
              placeholder="32A · Black, 34C · Blush"
              defaultValue={values.join(", ")}
            />
            <small>
              Enter each exact size and colour pair, separated by commas.
            </small>
          </>
        ) : (
          <>
            <small>
              Tap a choice to select it. Tap again to remove it. You can also
              type extra choices below, separated by commas.
            </small>
            {mode === "bra" ? (
              <>
                <OptionPicker
                  title="Band sizes"
                  name="sizes"
                  initial={cupSizes.length ? fits : bands}
                  presets={["30", ...bands, "44", "46"]}
                  required
                  placeholder="32, 34, 36"
                />
                <OptionPicker
                  title="Cup sizes"
                  name="cups"
                  initial={cupSizes.length ? cupSizes : cups}
                  presets={[...cups, "DD", "E", "F"]}
                  required
                  placeholder="A, B, C"
                />
              </>
            ) : (
              <OptionPicker
                title="Sizes"
                name="sizes"
                required
                initial={fits}
                presets={["XS", "S", "M", "L", "XL", "XXL", "3XL", "One size"]}
                placeholder="S, M, L"
              />
            )}
            <OptionPicker
              title="Colours (optional)"
              name="colours"
              initial={colours}
              presets={[
                "Black",
                "White",
                "Blush",
                "Nude",
                "Ivory",
                "Rose",
                "Navy",
                "Pink",
              ]}
              placeholder="Black, Blush, Ivory"
            />
            <small>
              All selected sizes will be available in every selected colour. For
              a limited range, choose Individual combinations above.
            </small>
          </>
        )}
      </div>
    </>
  );
}
function Edit({ p, cats }) {
  const [category, setCategory] = useState(p.category_id || "");
  const bra = cats.some(
    (c) => String(c.id) === String(category) && c.slug === "bras",
  );
  const [draft, setDraft] = useState({
    name: p.name,
    price: p.price,
    sale: p.sale_price,
    active: p.is_active,
    stock: p.in_stock ?? true,
    options: p.sizes || [],
  });
  function preview(form) {
    const f = new FormData(form);
    let options = [],
      issue;
    try {
      options = optionsFromForm(f);
    } catch (e) {
      issue = e.message;
    }
    setDraft({
      name: f.get("name"),
      price: f.get("price"),
      sale: f.get("sale_price"),
      active: f.has("active"),
      stock: f.has("stock"),
      options,
      issue,
    });
  }
  const [images, I] = useState(p.images || []),
    [handle, H] = useState(p.slug || ""),
    [manual, M] = useState(!!p.id),
    [progress, P] = useState("");
  const { run, busy, message } = useAction(),
    nav = useNavigate();
  function upload(e) {
    const files = [...e.target.files];
    e.target.value = "";
    run(async () => {
      try {
        for (const [i, file] of files.entries()) {
          P("Preparing image " + (i + 1) + " of " + files.length);
          const blob = await compress(file);
          const path = crypto.randomUUID() + ".webp";
          await read(
            pictures().upload(path, blob, {
              contentType: "image/webp",
              upsert: false,
            }),
          );
          I((prev) => [...prev, path]);
        }
      } finally {
        P("");
      }
    });
  }
  function move(i, to) {
    const list = [...images];
    list.splice(to, 0, ...list.splice(i, 1));
    I(list);
  }
  function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const sizes = optionsFromForm(f);
      const row = {
        name: f.get("name").trim(),
        slug: handle.trim(),
        description: f.get("description").trim(),
        price: Number(f.get("price")),
        sale_price: f.get("sale_price") ? Number(f.get("sale_price")) : null,
        category_id: f.get("category"),
        sizes,
        images,
        is_active: f.has("active"),
        in_stock: f.has("stock"),
      };
      if (!row.name || !row.slug)
        throw Error("Enter a product name and web address.");
      if (row.sale_price > row.price)
        throw Error("The sale price cannot exceed the regular price.");
      const q = api.from("products");
      await read(
        (p.id ? q.update(row).eq("id", p.id) : q.insert(row))
          .select("id")
          .single(),
      );
      nav("/admin/products", {
        replace: true,
        state: {
          saved:
            row.name +
            (row.is_active
              ? " saved and visible in the shop."
              : " saved as hidden."),
        },
      });
    });
  }
  return (
    <form
      className="editProduct"
      onSubmit={save}
      onClick={(e) => {
        if (e.target.closest(".optionPicker button")) {
          const form = e.currentTarget;
          requestAnimationFrame(() => preview(form));
        }
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        if (e.target.type !== "file")
          requestAnimationFrame(() => preview(form));
      }}
    >
      <h1>{p.id ? "Edit product" : "Add product"}</h1>
      <fieldset disabled={busy}>
        <div className="fields">
          <div className="panel">
            <h2>1. Product details</h2>
            <Input
              title="Product name"
              name="name"
              required
              maxLength={180}
              defaultValue={p.name}
              onChange={(e) => {
                if (!manual) H(slug(e.target.value));
              }}
            />
            <details className="urlEdit">
              <summary>Product link · created automatically</summary>
              <small>
                Only change this if you need a different link. Old links will
                stop working.
              </small>
              <Input
                title="Short link name (English letters, numbers and dashes)"
                required
                onInvalid={(e) => {
                  e.target.closest("details").open = true;
                }}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={handle}
                onChange={(e) => {
                  H(e.target.value);
                  M(!!e.target.value);
                }}
              />
            </details>
            <label>
              Category
              <select
                name="category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Choose category</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <Input
              title="Regular price (Rs.)"
              name="price"
              type="number"
              min=".01"
              step=".01"
              required
              defaultValue={p.price}
            />
            <Input
              title="Sale price in Rs. (optional)"
              name="sale_price"
              type="number"
              min=".01"
              step=".01"
              defaultValue={p.sale_price ?? ""}
            />
            <h2 className="optionsTitle">2. Sizes & colours</h2>
            <Sizing
              key={p.id || String(bra)}
              values={p.sizes || []}
              bra={bra}
            />
            <h2 className="optionsTitle">3. Store listing</h2>
            <Input
              title="Description"
              type="area"
              name="description"
              defaultValue={p.description}
            />
            <label className="check">
              <input
                type="checkbox"
                name="stock"
                defaultChecked={p.in_stock ?? true}
              />
              In stock
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={p.is_active}
              />
              Show in shop after saving
            </label>
          </div>
          <div>
            <section className="panel draftCard">
              <h2>Listing preview</h2>
              <div className="previewLine">
                {images[0] ? (
                  <img src={image(images[0])} alt="Cover" />
                ) : (
                  <span>Cover photo</span>
                )}
                <div>
                  <strong>{draft.name || "Product name"}</strong>
                  <small>
                    {cats.find((c) => String(c.id) === String(category))
                      ?.name || "Choose a category"}
                  </small>
                  {Number(draft.price) > 0 && (
                    <p>
                      {money(Number(draft.sale || draft.price))}{" "}
                      {draft.sale && <del>{money(Number(draft.price))}</del>}
                    </p>
                  )}
                </div>
              </div>
              <small>
                {draft.active ? "Visible in shop" : "Hidden from shop"} ·{" "}
                {draft.stock ? "In stock" : "Sold out"}
              </small>
              {draft.issue ? (
                <p>{draft.issue}</p>
              ) : (
                <details>
                  <summary>{draft.options.length} buying options</summary>
                  <div>
                    {draft.options.map((v) => (
                      <span key={v}>{v}</span>
                    ))}
                  </div>
                </details>
              )}
            </section>
            <section className="panel">
              <h2>Product photos</h2>
              <small>
                Add one or more photos. The first appears in the shop. Uploaded
                photos are public.
              </small>
              <Input
                title="Add photos"
                type="file"
                accept="image/*"
                multiple
                onChange={upload}
              />
              {progress && <p role="status">{progress}</p>}
              {images.map((path, i) => (
                <div key={path} className="galleryRow">
                  <img alt={"Product photo " + (i + 1)} src={image(path)} />
                  <div className="tools">
                    {i === 0 ? (
                      <b>Cover</b>
                    ) : (
                      <button type="button" onClick={() => move(i, 0)}>
                        Set cover
                      </button>
                    )}
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label="Move earlier"
                        onClick={() => move(i, i - 1)}
                      >
                        ↑
                      </button>
                    )}
                    {i < images.length - 1 && (
                      <button
                        type="button"
                        aria-label="Move later"
                        onClick={() => move(i, i + 1)}
                      >
                        ↓
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => I(images.filter((x) => x !== path))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </div>
        </div>
        {message}
        <div className="tools formActions">
          <button className="primary">
            {busy ? "Saving…" : "Save product"}
          </button>
          {p.id && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    "Delete " +
                      p.name +
                      "? Existing order history will be kept.",
                  )
                )
                  run(async () => {
                    await read(
                      api
                        .from("products")
                        .delete()
                        .eq("id", p.id)
                        .select("id")
                        .single(),
                    );
                    nav("/admin/products", { replace: true });
                  });
              }}
            >
              Delete product
            </button>
          )}
        </div>
      </fieldset>
    </form>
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
      const q = api.from("categories");
      await read(
        (edit.id ? q.update(values).eq("id", edit.id) : q.insert(values))
          .select("id")
          .single(),
      );
      e.target.reset();
      E({});
      reload();
      return "Category saved.";
    });
  }
  return (
    <>
      <h1>Categories</h1>
      <form key={edit.id || "new"} className="panel" onSubmit={submit}>
        <Input
          title="Category name"
          required
          name="name"
          maxLength={80}
          defaultValue={edit.name}
        />
        <Input
          title="Web address (optional)"
          name="slug"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={edit.slug}
        />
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
                    await read(
                      api
                        .from("categories")
                        .delete()
                        .eq("id", c.id)
                        .select("id")
                        .single(),
                    );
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
