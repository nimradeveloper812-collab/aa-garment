// One stock key is the exact order option, including cup and colour.
// Untracked products keep the existing manual switch and 99 per-line limit.
export function stockFor(product, option) {
  if (!product?.in_stock || !product.sizes?.includes(option)) return 0;
  if (product.variant_stock == null) return 99;
  const qty = product.variant_stock[option];
  return Number.isInteger(qty) && qty > 0 ? Math.min(99, qty) : 0;
}

export function stockTotal(counts) {
  return Object.values(counts).reduce((total, qty) => total + Number(qty), 0);
}

// Save only the options the shop still offers. New options start sold out.
export function stockChanges(product, counts, values) {
  if (counts == null)
    return product.variant_stock == null ? {} : { variant_stock: null };
  const stock = Object.fromEntries(
    values.map((value) => {
      const raw = Object.hasOwn(counts, value) ? counts[value] : 0;
      const qty = Number(raw);
      if (
        raw === "" ||
        !Number.isSafeInteger(qty) ||
        qty < 0 ||
        qty > 2147483647
      )
        throw Error(
          "Enter a whole stock quantity of zero or more for " + value + ".",
        );
      return [value, qty];
    }),
  );
  return { variant_stock: stock, in_stock: stockTotal(stock) > 0 };
}
