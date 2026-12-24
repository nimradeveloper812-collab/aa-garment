import { useState } from "react";
import { variant } from "../lib/variants";
import { stockTotal, isLow } from "../lib/stock";

const numberProps = {
  type: "number",
  min: 0,
  max: 2147483647,
  step: 1,
  inputMode: "numeric",
};

export default function StockFields({
  initialOption,
  values,
  counts,
  change,
  saved,
  threshold,
  onThreshold,
}) {
  const [bulk, setBulk] = useState("");
  const [filter, setFilter] = useState(() =>
    initialOption ? variant(initialOption).colour : "",
  );
  const tracked = counts != null;
  const groups = new Map();
  for (const value of values) {
    const row = variant(value);
    if (!groups.has(row.colour)) groups.set(row.colour, []);
    groups.get(row.colour).push(row);
  }
  const colour = groups.has(filter) ? filter : "";
  const visible = colour ? groups.get(colour).map((row) => row.value) : values;
  const units = (value) =>
    tracked && Object.hasOwn(counts, value) ? counts[value] : 0;
  const quantities = values.map(units);
  const total = stockTotal(quantities);
  const canApply =
    bulk !== "" &&
    Number.isInteger(Number(bulk)) &&
    Number(bulk) >= 0 &&
    Number(bulk) <= numberProps.max;
  const empty = quantities.filter((n) => Number(n) === 0).length;
  const low = quantities.filter((n) =>
    isLow(Number(n), Number(threshold)),
  ).length;
  function apply() {
    const qty = Number(bulk);
    if (
      visible.some(
        (value) => Number(units(value)) > 0 && Number(units(value)) !== qty,
      ) &&
      !confirm(
        "Replace quantities for all " +
          visible.length +
          (colour ? " " + colour : "") +
          " options with " +
          qty +
          " each?",
      )
    )
      return;
    change({
      ...counts,
      ...Object.fromEntries(visible.map((value) => [value, qty])),
    });
    setBulk("");
  }
  return (
    <div className="unitStock">
      <label className="check">
        <input
          type="checkbox"
          checked={tracked}
          onChange={(e) => {
            if (
              !e.target.checked &&
              (saved || quantities.some((n) => Number(n) > 0)) &&
              !confirm(
                "Stop tracking quantities? Saving will remove the counts. Use the In stock switch to manage the whole product.",
              )
            )
              return;
            change(e.target.checked ? {} : null);
            setBulk("");
            setFilter("");
          }}
        />
        <span>
          Track stock by size and colour
          <small>
            {tracked
              ? "Orders reduce stock automatically. Enter 0 to show Sold out."
              : "Set a separate quantity for each option."}
          </small>
        </span>
      </label>
      {tracked &&
        (!values.length ? (
          <small>Choose sizes and colours first.</small>
        ) : (
          <>
            <div className="stockSummary" role="status">
              <strong>
                {total} {total === 1 ? "unit" : "units"}
              </strong>
              <span>
                {low > 0 && <b className="lowCount">{low} low · </b>}
                {empty} of {values.length} sold out
              </span>
            </div>
            <label className="limitSetting">
              <span>
                Low stock alert
                <small>
                  Notify me when any option has this many units or fewer. Enter
                  0 to switch off.
                </small>
              </span>
              <input
                {...numberProps}
                required
                aria-label="Low stock alert"
                value={threshold}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onThreshold(e.target.value)}
              />
            </label>
            {groups.size > 1 && (
              <label>
                Show colours
                <select
                  value={colour}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setBulk("");
                  }}
                >
                  <option value="">All colours</option>
                  {[...groups.keys()].filter(Boolean).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            {visible.length > 1 && (
              <div className="stockBulk">
                <input
                  {...numberProps}
                  aria-label="Quantity for all shown options"
                  placeholder="Qty each"
                  value={bulk}
                  onChange={(e) => setBulk(e.target.value)}
                  ref={(el) =>
                    el?.setCustomValidity(
                      bulk
                        ? "Apply this quantity with the button beside it, or clear the box."
                        : "",
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (canApply) apply();
                    }
                  }}
                />
                <button type="button" onClick={apply} disabled={!canApply}>
                  {colour ? "Set shown sizes" : "Set all"} ({visible.length})
                </button>
              </div>
            )}
            <div className="stockGroups">
              {[...groups].map(
                ([name, rows]) =>
                  (!colour || name === colour) && (
                    <fieldset key={name}>
                      <legend>{name || "Sizes"}</legend>
                      <div className="unitGrid">
                        {rows.map(({ value, fit }) => (
                          <label
                            key={value}
                            className={
                              Number(units(value)) === 0
                                ? "emptyUnit"
                                : isLow(Number(units(value)), Number(threshold))
                                  ? "lowUnit"
                                  : ""
                            }
                          >
                            {fit}
                            {isLow(Number(units(value)), Number(threshold)) && (
                              <span>Low</span>
                            )}
                            <input
                              {...numberProps}
                              data-stock-option={value}
                              aria-label={"Stock for " + value}
                              required
                              value={units(value)}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                change({ ...counts, [value]: e.target.value })
                              }
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ),
              )}
            </div>
          </>
        ))}
    </div>
  );
}
