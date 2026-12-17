import { createClient } from "@supabase/supabase-js";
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
const categories = names.map((name, id) => ({ id, name, slug: slug(name) }));
const products = [
  "Rose Satin PJ Set",
  "Midnight Lace Set",
  "Ivory Bridal Robe",
  "Mauve Everyday Bra",
  "Sage Lounge Pants",
  "Blush Lace Briefs Duo",
  "Champagne Cami",
  "Navy Satin PJ Set",
  "Ruby Lace Slip",
  "Mauve Fleece Winter Set",
  "High Waist Shaping Shorts",
  "Lace Top Stockings",
].map((name, i) => ({
  id: "sample-" + i,
  name,
  slug: slug(name),
  category_id: [0, 1, 3, 4, 5, 6, 7, 0, 1, 2, 8, 9][i],
  price: [
    3950, 2690, 5200, 1850, 2150, 1390, 1950, 3850, 3290, 4600, 2100, 1450,
  ][i],
  sale_price: i === 0 ? 3290 : i === 4 ? 1790 : null,
  images: [i + ".jpg", ...(!i ? ["rose.jpg"] : [])],
  sizes: i === 3 ? ["32B", "34B", "36B", "38B"] : ["S", "M", "L", "XL"],
  in_stock: i !== 5,
  description: [
    "A button-front satin shirt with ivory piping and matching relaxed trousers.",
    "A black floral lace bra with matching briefs.",
    "An ivory wrap robe with lace cuffs and a matching sash.",
    "Smooth cups and adjustable straps for everyday wear.",
    "Relaxed satin trousers with a drawstring waist.",
    "Two lace briefs in soft blush and beige.",
    "A satin camisole with a softly draped neckline.",
    "A navy button-front shirt and matching trousers with contrast piping.",
    "A deep red satin slip finished with floral lace.",
    "Plush winter pyjamas with a cream collar and matching trousers.",
    "High-rise shaping shorts with a wide waistband.",
    "Sheer black stockings with floral lace bands.",
  ][i],
}));
export let db;
export async function catalog() {
  if (demo)
    return {
      categories,
      products,
      settings: {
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
  if (!url || !key) throw Error("Missing configuration");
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
    products: items.map((p) => ({
      ...p,
      images: (p.images || []).map(
        (path) =>
          db.storage.from("product-images").getPublicUrl(path).data.publicUrl,
      ),
    })),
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
