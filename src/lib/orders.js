import {
  demo,
  db,
  price,
  catalog,
  localPreview,
  previewCatalogue,
  previewKey,
} from "./catalog";
import { stockFor, stockTotal } from "./stock";

export const methods = {
  cod: "Cash on delivery",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank transfer",
};
export function account(s, m) {
  if (m === "cod") return null;
  const bank = m === "bank";
  const number = (bank ? s.iban : s[m + "_number"])?.trim();
  const title = s[m + "_title"]?.trim();
  const institution = bank ? s.bank_name?.trim() : methods[m];
  return number && title && institution ? { number, title, institution } : null;
}
export function quote(cart, { products, settings }) {
  const items = cart.map(({ product_id, size, qty }) => {
    const p = products.find((p) => p.id === product_id);
    const ok = !!(Number.isInteger(qty) && qty > 0 && qty <= stockFor(p, size));
    return {
      product_id,
      size,
      qty,
      name: p?.name,
      ok,
      amount: ok ? (Math.round(price(p) * 100) * qty) / 100 : 0,
    };
  });
  const subtotal =
    items.reduce((v, x) => v + Math.round(x.amount * 100), 0) / 100;
  const fee =
    settings.delivery_fee == null
      ? null
      : settings.free_delivery_above != null &&
          subtotal >= Number(settings.free_delivery_above)
        ? 0
        : Number(settings.delivery_fee);
  return {
    items,
    subtotal,
    fee,
    total: fee == null ? null : Math.round((subtotal + fee) * 100) / 100,
  };
}

export function mobile(str) {
  const n = str
    .trim()
    .replace(/[ ()-]/g, "")
    .replace(/^[+]?92/, "0");
  if (!/^03[0-9]{9}$/.test(n))
    throw Error("Enter a Pakistani mobile number starting with 03 or +92 3.");
  return n;
}
const types = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export async function checkFile(file) {
  if (!file?.size || !types[file.type] || file.size > 3145728)
    throw Error("Choose a JPG, PNG or WebP screenshot up to 3 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = Array.from(bytes, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    !{
      "image/png": /^89504e470d0a1a0a/,
      "image/jpeg": /^ffd8ff/,
      "image/webp": /^52494646........57454250/,
    }[file.type].test(signature)
  )
    throw Error(
      "The image format does not match the file. Choose another screenshot.",
    );
}
const demoOrders = new Map();
const demoTx = new Set();
async function hash(value) {
  const result = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(result)).join("-");
}
// Work on a fresh, detached copy and write once, only if every line succeeds.
function reservePreview(items) {
  const data = previewCatalogue();
  let changed = false;
  for (const { product_id, size, qty } of items) {
    const p = data.products.find((p) => p.id === product_id && p.is_active);
    if (!Number.isInteger(qty) || qty < 1 || qty > stockFor(p, size))
      throw Error("Stock changed. Please review your cart.");
    if (p.variant_stock == null) continue;
    p.variant_stock[size] -= qty;
    p.in_stock = stockTotal(p.variant_stock) > 0;
    p.stock_version = (p.stock_version ?? 0) + 1;
    changed = true;
  }
  if (changed) {
    try {
      localStorage.setItem(previewKey, JSON.stringify(data));
    } catch {
      throw Error(
        "Could not save stock. Allow browser storage for this preview.",
      );
    }
  }
}
async function simulate(phone, tx, items) {
  const code = tx ? await hash(tx.toLowerCase()) : null;
  if (code && (demoTx.has(code) || sessionStorage.getItem("aa-tx-" + code)))
    throw Error("This transaction ID has already been used.");
  const id = "AA-" + (100000 + Math.floor(Math.random() * 900000));
  const digest = await hash(id + phone);
  if (localPreview) reservePreview(items);
  demoOrders.set(id, digest);
  sessionStorage.setItem("aa-order-" + id, digest);
  if (code) {
    demoTx.add(code);
    sessionStorage.setItem("aa-tx-" + code, "1");
  }
  return id;
}
export async function submitOrder({
  testMode,
  customer,
  summary,
  method,
  destination,
  tx,
  file,
  proof,
}) {
  if (method !== "cod") {
    if (!destination) throw Error("Choose an available payment method.");
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$/.test(tx))
      throw Error(
        "Check the transaction ID. Use 3–100 characters without spaces.",
      );
    await checkFile(file);
  }
  if (demo || testMode) return simulate(customer.phone, tx, summary.items);
  if (summary.items.some((x) => String(x.product_id).startsWith("sample-")))
    throw Error("Sample items cannot be ordered.");
  const items = summary.items.map(({ product_id, size, qty }) => ({
    product_id,
    size,
    qty,
  }));
  const fresh = await catalog().catch(() => {
    throw Error("Could not check prices. Check your connection and try again.");
  });
  if (
    JSON.stringify(summary) !== JSON.stringify(quote(items, fresh)) ||
    JSON.stringify(destination) !==
      JSON.stringify(account(fresh.settings, method))
  )
    throw Error(
      "Your order details have changed. Review your cart before continuing. If you already paid, contact us first.",
    );
  let path = null;
  if (method !== "cod") {
    if (file !== proof.current?.file) {
      path = crypto.randomUUID() + "." + types[file.type];
      const { error } = await db.storage
        .from("payment-screenshots")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error)
        throw Error(
          "Screenshot upload failed. Check the file and connection. No order was submitted.",
        );
      proof.current = { file, path };
    }
    path = proof.current.path;
  }
  const { data, error } = await db.rpc("place_order", {
    customer,
    items,
    payment_method: method,
    transaction_id: tx,
    screenshot_path: path,
  });
  if (error?.code === "P0001") throw Error(error.message);
  if (error || !data)
    throw Error(
      "We could not confirm your order. Contact us before trying again. Do not pay twice.",
    );
  return data;
}
export async function track(number, phone, testMode) {
  if (demo || testMode) {
    const value =
      demoOrders.get(number) || sessionStorage.getItem("aa-order-" + number);
    return value === (await hash(number + phone))
      ? { order_status: "new" }
      : null;
  }
  const { data, error } = await db.rpc("track_order", {
    order_number: number,
    phone,
  });
  if (error)
    throw Error("Tracking is unavailable right now. Please try again.");
  return data?.[0];
}
export async function inquire(details) {
  if (demo) return;
  const { error } = await db.from("inquiries").insert(details);
  if (error)
    throw Error(
      "Could not send your inquiry. Please check your details and try again.",
    );
}
