import {
  demo,
  db,
  price,
  localPreview,
  previewCatalogue,
  previewKey,
} from "./catalog";
import { post } from "./requests";
import { stockFor, stockTotal } from "./stock";

export const methods = {
  cod: "Cash on delivery",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank transfer",
};
export const paymentLabels = {
  cod_pending: "COD Pending",
  under_verification: "Under Verification",
  paid: "Paid",
  rejected: "Rejected",
  refunded: "Refunded",
};
export function enabled(s, m) {
  return s[m + "_enabled"] ?? (m === "cod" || !!account(s, m));
}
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
const types = { "image/jpeg": "jpg", "image/png": "png" };
export async function checkFile(file) {
  if (!file?.size || !types[file.type] || file.size > 3145728)
    throw Error("Choose a JPG or PNG screenshot up to 3 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = Array.from(bytes, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    !{
      "image/png": /^89504e470d0a1a0a/,
      "image/jpeg": /^ffd8ff/,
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
function validateTx(tx) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$/.test(tx || ""))
    throw Error(
      "Check the transaction ID. Use 3–100 characters without spaces.",
    );
}
export const orderLines = (summary) =>
  summary.items.map(({ product_id, size, qty }) => ({ product_id, size, qty }));
export async function getQuote(summary, method) {
  const result = await post("quote", {
    items: orderLines(summary),
    payment_method: method,
  });
  if (
    !result ||
    result.total !== summary.total ||
    result.fee !== summary.fee ||
    result.lines.length !== summary.items.length ||
    !summary.items.every((item) =>
      result.lines.some(
        (row) =>
          row.product_id === item.product_id &&
          row.size === item.size &&
          row.qty === item.qty &&
          Math.round(row.unit_price * 100) * row.qty ===
            Math.round(item.amount * 100),
      ),
    )
  )
    throw Error("Order details changed. Review the cart before paying.");
  return result;
}
async function simulate(phone, tx, items, method) {
  const key = tx ? await hash(method + ":" + tx.toLowerCase()) : null;
  if (key && (demoTx.has(key) || sessionStorage.getItem("aa-tx-" + key)))
    throw Error(
      "This transaction ID has already been used for this payment method.",
    );
  const id = "AA-" + (100000 + Math.floor(Math.random() * 900000));
  const digest = await hash(id + phone);
  if (localPreview) reservePreview(items);
  const record = JSON.stringify({ digest, method });
  demoOrders.set(id, record);
  sessionStorage.setItem("aa-order-" + id, record);
  if (key) {
    demoTx.add(key);
    sessionStorage.setItem("aa-tx-" + key, "1");
  }
  return id;
}
export async function submitOrder({
  testMode,
  customer,
  summary,
  method,
  tx,
  file,
  senderName,
  senderNumber,
  verifiedQuote,
}) {
  if (method !== "cod") {
    validateTx(tx);
    if (senderName.length < 2 || senderName.length > 100)
      throw Error("Enter the sender’s name.");
    senderNumber = mobile(senderNumber);
    if (file) await checkFile(file);
  }
  if (demo || testMode)
    return simulate(customer.phone, tx, summary.items, method);
  if (
    !verifiedQuote ||
    summary.items.some((x) => String(x.product_id).startsWith("sample-"))
  )
    throw Error("Review the cart before continuing.");
  const form = new FormData();
  form.append(
    "order",
    JSON.stringify({
      customer,
      items: orderLines(summary),
      payment_method: method,
      expected_quote: verifiedQuote,
      transaction_id: tx,
      sender_name: senderName,
      sender_number: senderNumber,
    }),
  );
  if (file) form.append("proof", file);
  const result = await post("checkout", form).catch((error) => {
    if (!error.status || error.status >= 500)
      throw Error(
        "We could not confirm this order. Contact the shop before retrying. Do not pay twice.",
      );
    throw error;
  });
  if (!result?.number) throw Error("Contact us before placing another order.");
  return result.number;
}
export async function track(number, phone, testMode) {
  if (demo || testMode) {
    const value =
      demoOrders.get(number) || sessionStorage.getItem("aa-order-" + number);
    // Existing customers can still track real orders if the catalogue is hidden.
    if (!value)
      return demo ? null : post("track", { order_number: number, phone });
    const { digest, method } = JSON.parse(value);
    return digest === (await hash(number + phone))
      ? {
          order_status: "new",
          payment_status:
            method === "cod" ? "cod_pending" : "under_verification",
          payment_method: method,
        }
      : null;
  }
  return post("track", { order_number: number, phone });
}
export async function correctTransfer(number, phone, tx) {
  validateTx(tx);
  return post("correct", { order_number: number, phone, new_id: tx });
}
export async function inquire(details) {
  if (demo) return;
  const { error } = await db.from("inquiries").insert(details);
  if (error)
    throw Error(
      "Could not send your inquiry. Please check your details and try again.",
    );
}
