import { api, read, rows } from "./common";
import { localPreview, previewCatalogue, previewKey } from "../lib/catalog";
import { readPhoto } from "../lib/productPhotos";
const pictures = () => api.storage.from("product-images");
export function image(ref) {
  const { path } = readPhoto(ref);
  return localPreview
    ? path.startsWith("data:image/")
      ? path
      : "public/" + path
    : pictures().getPublicUrl(path).data.publicUrl;
}
export const slug = (name) =>
  name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const categories = async () =>
  localPreview
    ? previewCatalogue().categories
    : rows("categories", "sort_order", true);
export const products = async () =>
  localPreview ? previewCatalogue().products : rows("products");
export async function getProduct(id) {
  if (id === "new") return {};
  if (!localPreview)
    return read(api.from("products").select("*").eq("id", id).single());
  const p = previewCatalogue().products.find((p) => p.id === id);
  if (!p) throw Error("This product is no longer in the preview.");
  return p;
}

export async function saveRecord(table, id, changes, version) {
  if (!localPreview) {
    const q = api.from(table);
    const request =
      changes === null
        ? q.delete().eq("id", id)
        : id
          ? q.update(changes).eq("id", id)
          : q.insert(changes);
    if (id && changes && version != null) request.eq("stock_version", version);
    return read(request.select("id").single());
  }
  const data = previewCatalogue();
  const list = data[table];
  const i = list.findIndex((p) => p.id === id);
  if (id && i < 0)
    throw Error("This item has been removed. Refresh and try again.");
  if (changes === null) {
    if (
      table === "categories" &&
      data.products.some((p) => p.category_id === id)
    )
      throw Error("Move products out of this category first.");
    list.splice(i, 1);
  } else {
    if (
      changes.slug &&
      list.some((p) => p.slug === changes.slug && p.id !== id)
    )
      throw Error(
        "That link is already used. Choose a different name or edit the link.",
      );
    if (id) {
      const prev = list[i];
      const next = { ...prev, ...changes };
      if (table === "products") {
        if ((prev.stock_version ?? 0) !== (version ?? 0))
          throw Error(
            "Stock changed. Reopen this product to see the latest quantities.",
          );
        next.stock_version = (prev.stock_version ?? 0) + 1;
      }
      // A full save has moved any sample assignments into the image references.
      if (changes.images) delete next.colourPhotos;
      list[i] = next;
    } else {
      id = crypto.randomUUID();
      list.unshift({ ...changes, id });
    }
    if (table === "categories")
      list.sort((a, b) => a.sort_order - b.sort_order);
  }
  try {
    localStorage.setItem(previewKey, JSON.stringify(data));
  } catch {
    throw Error(
      "Could not save this preview. Allow browser storage or try fewer photos.",
    );
  }
  return { id };
}

export function prices(regular, sale) {
  const price = Number(regular),
    sale_price = sale === "" || sale == null ? null : Number(sale);
  if (!Number.isFinite(price) || price <= 0 || price >= 1e10)
    throw Error("Enter a regular price above zero.");
  if (
    sale_price !== null &&
    (!Number.isFinite(sale_price) || sale_price <= 0 || sale_price >= price)
  )
    throw Error("Set a sale price below the regular price, or leave it blank.");
  return { price, sale_price };
}

export async function compress(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Choose a JPG, PNG or WebP photo.");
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
        if (
          !blob ||
          !["image/webp", "image/jpeg", "image/png"].includes(blob.type)
        )
          throw Error("Try a different photo or browser.");
        if (blob.size < 150000) return blob;
      }
      edge = Math.floor(edge * 0.8);
    }
    throw Error("Try a smaller photo.");
  } finally {
    bitmap.close();
  }
}

export async function uploadPhoto(blob) {
  if (localPreview)
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error("Could not read this photo."));
      reader.readAsDataURL(blob);
    });
  const path = crypto.randomUUID() + "." + blob.type.split("/")[1];
  await read(
    pictures().upload(path, blob, { contentType: blob.type, upsert: false }),
  );
  return path;
}
