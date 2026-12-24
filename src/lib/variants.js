// Each allowed combination is one readable value in products.sizes.
// The order RPC checks the exact value, including colour, before accepting it.
export const bands = ["32", "34", "36", "38", "40", "42"];
export const cups = ["A", "B", "C", "D"];
export const unique = (values) => [...new Set(values.filter(Boolean))];
export const list = (raw) =>
  unique((raw || "").split(",").map((s) => s.trim()));
export function combinations(sizes, cupSizes = [], colours = []) {
  const fits = cupSizes.length
    ? sizes.flatMap((b) => cupSizes.map((c) => b + c))
    : sizes;
  return colours.length
    ? fits.flatMap((f) => colours.map((c) => f + " · " + c))
    : fits;
}
export function variant(value) {
  const [fit, colour = ""] = value.split(" · ");
  const match = /^(\d{2,3})\s*([A-Za-z]{1,4})$/.exec(fit);
  return { value, fit, size: match?.[1] || fit, cup: match?.[2] || "", colour };
}
export function dimensions(sizes = []) {
  const rows = sizes.map(variant);
  const fields = ["size", "cup", "colour"]
    .map((key) => ({
      key,
      values: unique(rows.map((row) => row[key])),
      label:
        key === "size"
          ? rows.every((row) => row.cup)
            ? "Band size"
            : "Size"
          : key === "cup"
            ? "Cup size"
            : "Colour",
    }))
    .filter((f) => f.values.length);
  return { rows, fields };
}
export const palette = {
  black: "#212122",
  ivory: "#fff9e7",
  white: "#ffffff",
  blush: "#efb5b8",
  rose: "#bc7479",
  sage: "#929c82",
  navy: "#243455",
  mauve: "#aa7b91",
  champagne: "#ecd5b0",
  emerald: "#155548",
  ruby: "#921c37",
  lilac: "#b8a3d5",
  blue: "#92afcf",
  cocoa: "#724736",
  nude: "#d5ad8c",
  sand: "#d5bd97",
  pink: "#e5a4b7",
  red: "#b32c32",
  cream: "#f5e6c9",
  beige: "#d8c5a6",
  grey: "#969797",
  brown: "#78543a",
  maroon: "#681c2e",
  green: "#50714f",
  leopard: "#986143",
  fuchsia: "#cc2264",
  cobalt: "#2347a8",
  lavender: "#c7a8e4",
  teal: "#14636b",
  purple: "#63377c",
  coral: "#eb8979",
  yellow: "#f6dc86",
  "powder blue": "#b1c9de",
  "rose stripe": "#efc7bf",
  "blue floral": "#aabfd7",
};
