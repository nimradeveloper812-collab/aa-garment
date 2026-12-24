import { useState } from "react";
import { money } from "../lib/catalog";
import {
  bands,
  cups,
  combinations,
  dimensions,
  palette,
  list,
  unique,
} from "../lib/variants";
import { Input } from "./common";

export function PriceFields({ draft, patch }) {
  const sale = Number(draft.sale_price),
    regular = Number(draft.price);
  return (
    <>
      <div className="priceInputs">
        <Input
          type="number"
          min=".01"
          max="9999999999.99"
          step=".01"
          inputMode="decimal"
          name="price"
          required
          title="Regular price (Rs.)"
          placeholder="2500"
          value={draft.price}
          onChange={(e) => patch({ price: e.target.value })}
        />
        <Input
          type="number"
          min=".01"
          max="9999999999.99"
          step=".01"
          inputMode="decimal"
          name="sale_price"
          title="Sale price (Rs.)"
          placeholder="Optional"
          value={draft.sale_price}
          onChange={(e) => patch({ sale_price: e.target.value })}
        />
      </div>
      {draft.sale_price !== "" &&
        regular > 0 &&
        (sale > 0 && sale < regular ? (
          <small className="saleHint">
            Customer pays {money(sale)} and saves {money(regular - sale)}.
          </small>
        ) : (
          <small className="priceError">
            Enter a sale price below {money(regular)} or clear it to end the
            sale.
          </small>
        ))}
    </>
  );
}
export function ListingOptions({ draft, patch, tracked }) {
  return (
    <div className="publishOptions">
      {!tracked && (
        <label className="check">
          <input
            type="checkbox"
            checked={draft.in_stock}
            onChange={(e) => patch({ in_stock: e.target.checked })}
          />
          <span>
            In stock
            <small>
              {draft.in_stock
                ? "Available to order when visible."
                : "Customers will see Sold out."}
            </small>
          </span>
        </label>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={draft.is_active}
          onChange={(e) => patch({ is_active: e.target.checked })}
        />
        <span>
          Show in shop
          <small>
            {draft.is_active
              ? "Visible to customers after saving."
              : "Only admins can see this product."}
          </small>
        </span>
      </label>
    </div>
  );
}

const standard = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One size"];
const bandPresets = ["28", "30", ...bands, "44", "46", "48"];
const cupPresets = [...cups, "DD", "E", "F", "G"];
const shades = [
  "Black",
  "White",
  "Nude",
  "Blush",
  "Pink",
  "Ivory",
  "Rose",
  "Maroon",
  "Navy",
  "Red",
  "Beige",
  "Grey",
];

export function readOptions(values = []) {
  const { fields } = dimensions(values);
  const options = (key) => fields.find((f) => f.key === key)?.values || [];
  const sizes = options("size"),
    cup = options("cup"),
    colours = options("colour");
  const all = combinations(sizes, cup, colours),
    existing = new Set(values);
  const legacy = values.some((v) => !all.includes(v));
  return {
    mode: legacy ? "custom" : cup.length ? "bra" : "standard",
    standard: cup.length ? [] : sizes,
    bands: cup.length ? sizes : [],
    cups: cup,
    colours,
    excluded: all.filter((v) => !existing.has(v)),
    raw: legacy ? values.join(", ") : "",
  };
}
export function availableOptions(o) {
  if (o.mode === "custom") return list(o.raw);
  const sizes = o.mode === "bra" ? o.bands : o.standard;
  if (!sizes.length || (o.mode === "bra" && !o.cups.length)) return [];
  const excluded = new Set(o.excluded);
  return combinations(sizes, o.mode === "bra" ? o.cups : [], o.colours).filter(
    (v) => !excluded.has(v),
  );
}
function Choices({ title, values, presets, onChange, example, kind }) {
  const [extra, setExtra] = useState("");
  const [error, fail] = useState("");
  const all = unique([
    ...presets.filter(
      (v) =>
        !values.some((x) => x !== v && x.toLowerCase() === v.toLowerCase()),
    ),
    ...values,
  ]);
  function add() {
    let more = list(extra);
    if (kind === "cups") more = more.map((v) => v.toUpperCase());
    if (!more.length) return;
    if (more.some((v) => v.includes("·") || v.length > 35)) {
      fail("Use short names without the · character.");
      return;
    }
    if (kind === "bands" && more.some((v) => !/^\d{2,3}$/.test(v))) {
      fail("Use numbers for bands, like 32 or 34.");
      return;
    }
    if (kind === "cups" && more.some((v) => !/^[A-Z]{1,4}$/.test(v))) {
      fail("Use letters for cups, like B or DD.");
      return;
    }
    if (
      kind === "standard" &&
      more.some((v) => /^\d{2,3}\s*[a-z]{1,4}$/i.test(v))
    ) {
      fail("For a band and cup, choose Bra sizes above.");
      return;
    }
    const choices = [...values];
    for (const item of more) {
      const value =
        presets.find((x) => x.toLowerCase() === item.toLowerCase()) || item;
      if (!choices.some((x) => x.toLowerCase() === value.toLowerCase()))
        choices.push(value);
    }
    onChange(choices);
    setExtra("");
    fail("");
  }
  return (
    <fieldset className="optionPicker">
      <legend>{title}</legend>
      <div className="optionChoices">
        {all.map((value) => {
          const active = values.includes(value);
          return (
            <button
              type="button"
              key={value}
              aria-pressed={active}
              aria-label={value}
              onClick={() =>
                onChange(
                  active
                    ? values.filter((v) => v !== value)
                    : all.filter((v) => v === value || values.includes(v)),
                )
              }
            >
              {kind === "colours" && (
                <i
                  className="shade"
                  style={{ backgroundColor: palette[value.toLowerCase()] }}
                />
              )}
              {value}
            </button>
          );
        })}
      </div>
      <div className="customChoice">
        <input
          value={extra}
          aria-label={"Other " + title.toLowerCase()}
          placeholder={example}
          onChange={(e) => {
            setExtra(e.target.value);
            fail("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={(e) => {
            if (e.relatedTarget !== e.target.nextElementSibling) add();
          }}
          data-extra={extra.trim() || undefined}
        />
        <button
          type="button"
          onClick={add}
          aria-label={"Add " + title.toLowerCase()}
        >
          Add
        </button>
      </div>
      {error && <small className="priceError">{error}</small>}
    </fieldset>
  );
}
function Availability({ options: o, patch, values }) {
  const fits =
    o.mode === "bra"
      ? o.cups.length
        ? combinations(o.bands, o.cups)
        : []
      : o.standard;
  if (!fits.length) return null;
  const count = fits.length * Math.max(1, o.colours.length);
  const skip = new Set(o.excluded);
  return (
    <details className="availability">
      <summary>
        Available combinations · {values.length} of {count}
      </summary>
      <small>
        Untick styles you do not sell. For a temporary sellout, keep the tick
        and enter 0 under Stock &amp; visibility.
      </small>
      {(o.colours.length ? o.colours : [""]).map((colour) => (
        <fieldset key={colour}>
          <legend>{colour || "Available sizes"}</legend>
          <div className="optionChoices">
            {fits.map((f) => {
              const name = colour ? f + " · " + colour : f;
              return (
                <button
                  key={f}
                  type="button"
                  aria-label={name}
                  aria-pressed={!skip.has(name)}
                  onClick={() =>
                    patch({
                      excluded: skip.has(name)
                        ? o.excluded.filter((x) => x !== name)
                        : [...o.excluded, name],
                    })
                  }
                >
                  {f}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {values.length < count && (
        <button type="button" onClick={() => patch({ excluded: [] })}>
          Make all available
        </button>
      )}
    </details>
  );
}
export function SizeFields({ options, change, values }) {
  const patch = (values) => change({ ...options, ...values });
  const bra = options.mode === "bra";
  return (
    <>
      <fieldset className="sizeMode">
        <legend>Size type</legend>
        <div>
          <button
            type="button"
            aria-pressed={!bra && options.mode === "standard"}
            onClick={() => patch({ mode: "standard" })}
          >
            Standard sizes
          </button>
          <button
            type="button"
            aria-pressed={bra}
            onClick={() => patch({ mode: "bra" })}
          >
            Bra sizes
          </button>
          {options.raw !== "" || options.mode === "custom" ? (
            <button
              type="button"
              aria-pressed={options.mode === "custom"}
              onClick={() => patch({ mode: "custom" })}
            >
              Custom list
            </button>
          ) : null}
        </div>
      </fieldset>
      {options.mode === "custom" ? (
        <Input
          title="Individual options separated by commas"
          type="area"
          value={options.raw}
          onChange={(e) => patch({ raw: e.target.value })}
        />
      ) : (
        <>
          <small>Tap to select. Tap again to remove.</small>
          {bra ? (
            <div key="bra">
              <Choices
                kind="bands"
                title="Band sizes"
                example="Other band"
                presets={bandPresets}
                values={options.bands}
                onChange={(bands) => patch({ bands })}
              />
              <Choices
                kind="cups"
                title="Cup sizes"
                example="Other cup"
                presets={cupPresets}
                values={options.cups}
                onChange={(cups) => patch({ cups })}
              />
            </div>
          ) : (
            <Choices
              key="standard"
              title="Sizes"
              kind="standard"
              example="Other size"
              presets={standard}
              values={options.standard}
              onChange={(standard) => patch({ standard })}
            />
          )}
          <Choices
            title="Colours"
            kind="colours"
            example="Other colour"
            presets={shades}
            values={options.colours}
            onChange={(colours) => patch({ colours })}
          />
          <small>
            Leave colours blank for a single style. All selected sizes are
            offered in each colour unless you switch them off below.
          </small>
          <Availability options={options} patch={patch} values={values} />
        </>
      )}
    </>
  );
}
