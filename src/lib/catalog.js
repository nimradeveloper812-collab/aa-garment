import { bands, cups, combinations } from "./variants";
import { instagram, reelStyles } from "./reelStyles";
import { resolveGallery } from "./productPhotos";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
export const demo = location.protocol === "file:" || (!url && !key);
const names = [
  "PJs",
  "Lingerie",
  "Winter Nightwear",
  "Bridal Sets",
  "Bras",
  "Bottoms",
  "Underwear",
  "Tops",
  "Shapewear",
  "Stockings",
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const categories = names.map((name, id) => ({
  id,
  name: name === "PJs" ? "Pyjamas" : name,
  slug: slug(name),
}));
// Sample styles only. Keep image numbers stable for existing saved items.
const samples = [
  {
    image: 0,
    name: "Rose Satin PJ Set",
    category: "pjs",
    price: 3950,
    description:
      "A button-front satin shirt with ivory piping and matching relaxed trousers.",
  },
  {
    image: 1,
    name: "Midnight Lace Set",
    category: "lingerie",
    price: 2690,
    description: "A black floral lace bra with matching briefs.",
  },
  {
    image: 2,
    name: "Ivory Bridal Robe",
    category: "bridal-sets",
    price: 5200,
    description: "An ivory wrap robe with lace cuffs and a matching sash.",
  },
  {
    image: 3,
    name: "Mauve Everyday Bra",
    category: "bras",
    price: 1850,
    description: "Smooth cups and adjustable straps for everyday wear.",
  },
  {
    image: 4,
    name: "Sage Lounge Pants",
    category: "bottoms",
    price: 2150,
    description: "Relaxed satin trousers with a drawstring waist.",
  },
  {
    image: 5,
    name: "Blush Lace Briefs Duo",
    category: "underwear",
    price: 1390,
    description: "Two lace briefs in soft blush and beige.",
  },
  {
    image: 6,
    name: "Champagne Cami",
    category: "tops",
    price: 1950,
    description: "A satin camisole with a softly draped neckline.",
  },
  {
    image: 7,
    name: "Navy Satin PJ Set",
    category: "pjs",
    price: 3850,
    description:
      "A navy button-front shirt and matching trousers with contrast piping.",
  },
  {
    image: 8,
    name: "Ruby Lace Slip",
    category: "lingerie",
    price: 3290,
    description: "A deep red satin slip finished with floral lace.",
  },
  {
    image: 9,
    name: "Mauve Fleece Winter Set",
    category: "winter-nightwear",
    price: 4600,
    description:
      "Plush winter pyjamas with a cream collar and matching trousers.",
  },
  {
    image: 10,
    name: "High Waist Shaping Shorts",
    category: "shapewear",
    price: 2100,
    description: "High-rise shaping shorts with a wide waistband.",
  },
  {
    image: 11,
    name: "Lace Top Stockings",
    category: "stockings",
    price: 1450,
    description: "Sheer black stockings with floral lace bands.",
  },
  {
    image: 12,
    name: "Sage Satin Pyjamas",
    category: "pjs",
    price: 3890,
    description:
      "A sage green button-front pyjama set with ivory piping and a chest pocket.",
  },
  {
    image: 13,
    name: "Rose Stripe Cotton Pyjamas",
    category: "pjs",
    price: 3490,
    description:
      "Fine pink stripes on cream cotton with a notched collar and pink piping.",
  },
  {
    image: 14,
    name: "Lilac Sherpa Pyjamas",
    category: "winter-nightwear",
    price: 4790,
    description:
      "A plush lilac winter set with an ivory fleece collar and a patch pocket.",
  },
  {
    image: 15,
    name: "Champagne Lace Bridal Robe",
    category: "bridal-sets",
    price: 5450,
    description:
      "A champagne satin wrap robe with wide lace cuffs and a matching tie belt.",
  },
  {
    image: 16,
    name: "Emerald Lace Slip",
    category: "lingerie",
    price: 3150,
    description:
      "A deep green floral lace slip with thin straps and a scalloped hem.",
  },
  {
    image: 17,
    name: "Blush Padded Bra",
    category: "bras",
    price: 1990,
    description: "Smooth cups with adjustable straps and a small centre bow.",
  },
  {
    image: 18,
    name: "Cocoa Lounge Pants",
    category: "bottoms",
    price: 2290,
    description:
      "Cocoa brown lounge trousers with an elastic waist and matching drawstring.",
  },
  {
    image: 19,
    name: "Black Lace Trim Cami",
    category: "tops",
    price: 1890,
    description:
      "A black satin camisole with lace edging at the neckline and hem.",
  },
  {
    image: 20,
    name: "Cloud Cotton Briefs Duo",
    category: "underwear",
    price: 1490,
    description:
      "A pair of high-waisted cotton briefs in powder blue and ivory.",
  },
  {
    image: 21,
    name: "Onyx Shaping Shorts",
    category: "shapewear",
    price: 2350,
    description:
      "Black shaping shorts with a broad high waist and seamless leg openings.",
  },
  {
    image: 22,
    name: "Sand Lace Stockings",
    category: "stockings",
    price: 1550,
    description:
      "Sheer beige thigh-high stockings with wide floral lace bands.",
  },
  {
    image: 23,
    name: "Blue Daisy Satin Pyjamas",
    category: "pjs",
    price: 4090,
    description:
      "A powder blue button-front set with a white daisy print and cream piping.",
  },
];
const colourOptions = [
  ["Rose", "Ivory", "Navy"],
  ["Black", "Ruby"],
  ["Ivory", "Champagne"],
  ["Mauve", "Black", "Nude", "Blush"],
  ["Sage", "Cocoa", "Black"],
  ["Blush", "Ivory"],
  ["Champagne", "Black"],
  ["Navy", "Sage", "Rose"],
  ["Ruby", "Emerald", "Black"],
  ["Mauve", "Lilac"],
  ["Nude", "Black"],
  ["Black", "Sand"],
  ["Sage", "Rose", "Navy"],
  ["Rose stripe", "Blue"],
  ["Lilac", "Mauve", "Cream"],
  ["Champagne", "Ivory"],
  ["Emerald", "Black", "Ruby"],
  ["Blush", "Black", "Nude", "Ivory"],
  ["Cocoa", "Black", "Sage"],
  ["Black", "Champagne", "Ivory"],
  ["Powder blue", "Ivory"],
  ["Black", "Nude"],
  ["Sand", "Black"],
  ["Blue floral", "Pink"],
];
function sampleProduct({
  image,
  name,
  category,
  price,
  description,
  reel,
  colourReels,
  hasColourPhotos = [3, 17].includes(image),
  styleCode,
  colours = colourOptions[image],
  bandAndCup = [1, 3, 17].includes(image),
  sizes = ["S", "M", "L", "XL"],
}) {
  const photo = (suffix = "") => (demo ? "" : "/") + image + suffix + ".jpg";
  const colourPhotos = hasColourPhotos
    ? Object.fromEntries(
        colours.map((c, i) => [c, photo(i ? "-" + c.toLowerCase() : "")]),
      )
    : undefined;
  return {
    id: "sample-" + image,
    name:
      image === 17
        ? "Classic Padded Bra"
        : image === 3
          ? "Everyday T-Shirt Bra"
          : name,
    slug: slug(name),
    colourPhotos,
    reel,
    colourReels,
    styleCode,
    category_id: categories.find((c) => c.slug === category).id,
    price,
    description,
    sale_price:
      { 0: 3290, 4: 1790, 14: 4190, 19: 1590, 23: 3690 }[image] ?? null,
    images: colourPhotos
      ? Object.values(colourPhotos)
      : [
          photo(),
          ...(image === 0
            ? ["rose.jpg"]
            : image === 12
              ? ["sage.jpg"]
              : []
          ).map((src) => (demo ? src : "/" + src)),
        ],
    sizes: bandAndCup
      ? combinations(bands, cups, colours)
      : combinations(sizes, [], colours),
    in_stock: true,
  };
}
// Mix collections on the first page, preserving the same IDs on every visit.
const displayOrder = [
  23, 15, 14, 0, 17, 18, 19, 13, 20, 21, 22, 8, 1, 9, 2, 7, 6, 3, 5, 4, 12, 16,
  10, 11,
];
const featured = [...reelStyles, ...displayOrder.map((i) => samples[i])].map(
  sampleProduct,
);
// Sample checkout runs locally. A published product replaces the entire sample range.
export const localPreview = location.protocol === "file:";
export const previewKey = "aa-preview-catalogue-1";
// Private to the offline preview. Never use local edits for the connected shop.
export function previewCatalogue() {
  if (!localPreview) throw Error("Open the offline preview to practise.");
  try {
    const saved = JSON.parse(localStorage.getItem(previewKey));
    if (saved?.categories && saved?.products) return saved;
  } catch {
    // The sample shop can still be browsed with browser storage turned off.
  }
  return {
    categories: categories.map((c, i) => ({
      ...c,
      id: String(c.id),
      sort_order: i + 1,
    })),
    products: featured.map((p) => ({
      ...p,
      category_id: String(p.category_id),
      is_active: true,
    })),
  };
}
function sampleStore() {
  const source = localPreview && previewCatalogue();
  return {
    categories: source ? source.categories : categories,
    products: (source
      ? source.products.filter((p) => p.is_active)
      : featured
    ).map((p) => resolveGallery(p)),
    testMode: true,
    settings: {
      instagram_url: instagram,
      delivery_fee: 200,
      free_delivery_above: 5000,
      jazzcash_number: "DEMO-JAZZ",
      jazzcash_title: "Sample only",
      easypaisa_number: "DEMO-EASY",
      easypaisa_title: "Sample only",
      iban: "DEMO-IBAN",
      bank_title: "Sample only",
      bank_name: "Example bank",
    },
  };
}
export function storefront(data) {
  return data.testMode || data.products.length ? data : sampleStore();
}
export let db;
export async function catalog() {
  if (demo) return sampleStore();
  if (!url || !key) throw Error("Missing configuration");
  const { createClient } = await import("@supabase/supabase-js");
  db ??= createClient(url, key, {
    auth: {
      storageKey: "aa-public",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const read = async (query) => {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  };
  async function all(query) {
    let rows = [];
    for (;;) {
      const page = await read(query.range(rows.length, rows.length + 499));
      rows.push(...page);
      if (page.length < 500) return rows;
    }
  }
  const [cats, items, settings] = await Promise.all([
    all(db.from("categories").select("*").order("sort_order").order("id")),
    all(
      db
        .from("products")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .order("id"),
    ),
    read(
      db
        .from("site_settings")
        .select(
          "whatsapp_number,whatsapp_default_message,instagram_url,tiktok_url,email,delivery_fee,free_delivery_above,about_text,jazzcash_number,jazzcash_title,easypaisa_number,easypaisa_title,bank_name,iban,bank_title",
        )
        .maybeSingle(),
    ),
  ]);
  return {
    categories: cats,
    products: items.map((p) =>
      resolveGallery(
        p,
        (path) =>
          db.storage.from("product-images").getPublicUrl(path).data.publicUrl,
      ),
    ),
    settings: settings || {},
  };
}
export const price = (p) => Number(p.sale_price ?? p.price);
export const money = (n) => "Rs. " + Number(n).toLocaleString("en-PK");
export function whatsapp(s, product) {
  const number = s.whatsapp_number?.replace(/\D/g, "").replace(/^0/, "92");
  if (!number) return "";
  const message =
    (s.whatsapp_default_message || "Hello AA Garments!") +
    (product
      ? " I have a question about " + product.name + " " + location.href
      : "");
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}
