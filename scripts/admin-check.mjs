import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("artwork", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "msedge",
});
const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
p.setDefaultTimeout(9500);
const show = (text) => p.getByText(text, { exact: true }).first().waitFor();
const click = (text) => p.getByText(text, { exact: true }).first().click();
const field = (name) => p.getByLabel(name, { exact: true });
const menu = async (label) => {
  if (!(await p.locator(".adminMenu").isVisible()))
    await p.locator(".menuToggle").click();
  await p.locator(".adminMenu").getByText(label, { exact: true }).click();
};
const check = async () =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Mobile overflow " + p.url(),
  );
const user = {
  id: crypto.randomUUID(),
  email: "owner@example.invalid",
  app_metadata: {},
  user_metadata: {},
  aud: "authenticated",
};
const order = {
  id: "o1",
  customer_name: "Demo customer",
  city: "Karachi",
  address: "Test Street",
  phone: "03000000000",
  order_number: "AA-000123",
  payment_method: "bank",
  payment_status: "under_verification",
  order_status: "new",
  screenshot_path: "sample.png",
  transaction_id: "TEST",
  subtotal: 1000,
  delivery_fee: 200,
  total: 1200,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  order_items: [
    { id: "i", product_name: "Test set", size: "M", qty: 1, unit_price: 1000 },
  ],
};
const content = {
  orders: [order],
  admin_history: [],
  categories: [{ id: "cat", slug: "pjs", name: "PJs", sort_order: 1 }],
  products: [],
  inquiries: [
    {
      id: "inq",
      name: "Test buyer",
      phone: "03000000000",
      message: "Test inquiry",
      status: "new",
      created_at: new Date().toISOString(),
    },
  ],
  site_settings: [{ id: 1 }],
};
let server,
  live,
  authorized = false,
  uploads = 0;
const login = async () => {
  await field("Email").fill(user.email);
  await field("Password").fill(crypto.randomUUID());
  await click("Sign in");
};
try {
  live = await preview({ preview: { host: "127.0.0.1" } });
  await p.route("https://**", (route) => route.abort());
  let signedIn = false;
  await p.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const error = (status, message) =>
      route.fulfill({ status, json: { error: message } });
    if (path === "/api/logout") {
      signedIn = false;
      return route.fulfill({ json: { ok: true } });
    }
    if (path === "/api/login") {
      if (!authorized)
        return error(403, "This account does not have admin access.");
      signedIn = true;
    }
    if (!signedIn) return error(401, "Please sign in.");
    return route.fulfill({ json: { access_token: "test-owner-access" } });
  });
  await p.goto(live.resolvedUrls.local[0] + "admin/settings");
  await show("Store sign in");
  await check();
  assert.match(
    await p.locator("meta[name=robots]").getAttribute("content"),
    /noindex/,
  );
  await p.screenshot({ path: "artwork/admin-login.jpg" });
  server = await createServer({
    envFile: false,
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        "https://mock.invalid",
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("test"),
    },
  });
  await server.listen();
  const root = server.resolvedUrls.local[0] + "admin";
  await p.route("https://mock.invalid/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method();
    const table = path.split("/").at(-1);
    const send = (json) => route.fulfill({ json });
    if (table === "payment_summary")
      return send({ today: 1, pending: 1, cod: 0, paid: 0 });
    if (table === "review_payment") {
      const payload = req.postDataJSON();
      if (req.headers().authorization !== "Bearer test-owner-access")
        errors.push("Missing admin token");
      order.payment_status = {
        reject: "rejected",
        approve: "paid",
        collect: "paid",
        refund: "refunded",
      }[payload.decision];
      order.rejection_reason = payload.reason;
      order.updated_at = new Date().toISOString();
      return send(null);
    }
    if (path.includes("/storage/") && method === "GET")
      return route.fulfill({ path: "public/1.jpg" });
    if (path.includes("/storage/")) {
      const buf = req.postDataBuffer();
      if (buf.includes(Buffer.from("WEBP")) && buf.length < 151000) uploads++;
      return send({ Key: table });
    }
    const list = content[table];
    if (!list) return route.fulfill({ status: 404 });
    if (!authorized) errors.push("unauthorized " + table);
    if (method === "HEAD")
      return route.fulfill({
        status: 200,
        headers: {
          "Content-Range": "0-0/1",
          "access-control-expose-headers": "content-range",
        },
      });
    if (method === "POST") {
      list.push({
        ...req.postDataJSON(),
        id: crypto.randomUUID(),
        ...(table === "products" && { stock_version: 0, variant_stock: null }),
      });
      return send(list.at(-1));
    }
    if (method === "DELETE") return send(list.pop());
    if (method === "PATCH") {
      if (table === "products") {
        const expected = "eq." + list[0].stock_version;
        if (url.searchParams.get("stock_version") !== expected) {
          return route.fulfill({
            status: 406,
            json: { code: "PGRST116", message: "Row changed" },
          });
        }
        list[0].stock_version++;
      }
      Object.assign(list[0], req.postDataJSON(), {
        updated_at: new Date().toISOString(),
      });
      return send(list[0]);
    }
    return send(url.searchParams.has("id") ? list[0] : list);
  });
  await p.goto(root);
  await login();
  await show("This account does not have admin access.");
  authorized = true;
  await login();
  await show("Latest new orders");
  assert.equal(await p.locator(".wa").count(), 0);
  await check();
  await p.screenshot({ path: "artwork/admin-overview.jpg", fullPage: true });
  await menu("Payments");
  await check();
  await show("AA-000123");
  await p.screenshot({
    path: "artwork/payment-list-mobile.jpg",
    fullPage: true,
  });
  await field("Search payments").fill("TEST");
  const download = p.waitForEvent("download");
  await click("Export CSV");
  assert.equal(
    (await download).suggestedFilename(),
    "AA-Garments-payments.csv",
  );
  await menu("Orders");
  await click("Review payments");
  await click("AA-000123");
  await show("Refresh screenshot");
  await check();
  await click("Reject");
  assert.ok(
    await p.getByText("Confirm rejection", { exact: true }).isDisabled(),
  );
  await field("Rejection reason").fill("Check number");
  await click("Confirm rejection");
  await show("Rejected");
  assert.equal(order.rejection_reason, "Check number");
  order.payment_status = "under_verification";
  order.transaction_id = "FIXED";
  await p.reload();
  await click("Approve");
  await show("Paid");
  await p.locator(".work select").selectOption("confirmed");
  await click("Save order");
  await click("Print / Share");
  await p.getByText(/Cash to collect: Rs. 0/).waitFor();
  assert.equal(order.order_status, "confirmed");
  order.payment_method = "cod";
  order.transaction_id = null;
  order.screenshot_path = null;
  order.payment_status = "cod_pending";
  await p.goto(root + "/orders/o1");
  await click("Confirm cash received");
  await show("Paid");
  await click("Record refund");
  await show("Refunded");
  await menu("Products");
  await click("Add product");
  await field("Product name").fill("Rose Test");
  await p.locator(".work select").selectOption("cat");
  await field("Regular price (Rs.)").fill("2400");
  await click("M");
  await click("L");
  await click("Black");
  await click("Pink");
  await p.locator(".availability summary").click();
  await p.getByRole("button", { name: "M · Pink", exact: true }).click();
  await field("Add photos").setInputFiles(["public/rose.jpg", "public/1.jpg"]);
  await field("Colour for photo 1").selectOption("Pink");
  await field("Colour for photo 2").selectOption("Black");
  await click("Set cover");
  assert.equal(uploads, 0);
  await check();
  await click("Save product");
  await p.locator(".stockItem").getByText("Rose Test").waitFor();
  assert.equal(uploads, 2);
  assert.equal(content.products[0].slug, "rose-test");
  const references = content.products[0].images;
  assert(references[0].endsWith("#aa-colour=Black"));
  assert(references[1].endsWith("#aa-colour=Pink"));
  assert.deepEqual(content.products[0].sizes, [
    "M · Black",
    "L · Black",
    "L · Pink",
  ]);
  assert.equal(content.products[0].is_active, false);
  await click("Quick edit");
  await field("Sale price (Rs.)").fill("1950");
  await p.getByLabel("Show in shop", { exact: false }).check();
  await p.getByLabel("In stock", { exact: false }).uncheck();
  await click("Save changes");
  await p.locator(".stockState .sold").waitFor();
  assert.equal(content.products[0].sale_price, 1950);
  assert.equal(content.products[0].in_stock, false);
  assert.equal(content.products[0].is_active, true);
  await click("Edit");
  assert.equal(await field("Colour for photo 1").inputValue(), "Black");
  assert.equal(await field("Colour for photo 2").inputValue(), "Pink");
  await p.getByLabel("In stock", { exact: false }).check();
  await field("Product name").fill("Updated name");
  await click("Save product");
  await p.locator(".stockItem").getByText("Updated name").waitFor();
  assert.deepEqual(content.products[0].sizes, [
    "M · Black",
    "L · Black",
    "L · Pink",
  ]);
  assert.equal(uploads, 2);
  assert.deepEqual(content.products[0].images, references);
  await p.goto(server.resolvedUrls.local[0] + "product/rose-test");
  await click("L");
  for (const [i, colour] of ["Black", "Pink"].entries()) {
    await p.locator('.variants [aria-label="' + colour + '"]').click();
    const expected =
      "https://mock.invalid/storage/v1/object/public/product-images/" +
      references[i].split("#")[0];
    assert.equal(
      await p.locator(".gallery .enlarge img").getAttribute("src"),
      expected,
    );
  }
  await p.goto(root + "/products");
  await click("Quick edit");
  await p.getByLabel(/Track stock by size/).check();
  await field("Low stock alert").fill("2");
  await field("Stock for M · Black").fill("2");
  await field("Stock for L · Pink").fill("1");
  await click("Save changes");
  await show("3 in stock");
  assert.equal(content.products[0].low_stock_threshold, 2);
  assert.deepEqual(content.products[0].variant_stock, {
    "M · Black": 2,
    "L · Black": 0,
    "L · Pink": 1,
  });
  await click("Quick edit");
  await field("Stock for L · Pink").fill("5");
  content.products[0].stock_version++;
  await click("Save changes");
  await p
    .locator(".quickEditBox [role=alert]")
    .filter({ hasText: /record changed/ })
    .waitFor();
  assert.equal(content.products[0].variant_stock["L · Pink"], 1);
  await p.keyboard.press("Escape");
  await p.goto(root);
  await p.locator(".alertSummary").waitFor();
  assert.match(
    await p.locator(".alertSummary").innerText(),
    /L · Pink · 1 left/,
  );
  await p.locator(".stockBell").click();
  assert.equal(await p.locator(".alertList a").count(), 2);
  // Use a local stand-in so this test never asks for permission or sends a system alert.
  await p.evaluate(() => {
    window.alertBodies = [];
    window.Notification = class {
      static permission = "default";
      static async requestPermission() {
        return (this.permission = "granted");
      }
      constructor(title, options) {
        window.alertBodies.push(options.body);
      }
      close() {}
    };
  });
  await p.getByLabel(/Browser notifications/).check();
  await p.getByRole("button", { name: "Close stock alerts" }).click();
  await p.evaluate(() =>
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    }),
  );
  async function adjust(units, count) {
    content.products[0].variant_stock["M · Black"] = units;
    content.products[0].stock_version++;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p
      .getByRole("button", { name: "Stock alerts, " + count + " low" })
      .waitFor();
  }
  await adjust(5, 1);
  await adjust(2, 2);
  await p.locator(".stockToast").waitFor();
  await p.getByRole("button", { name: "Dismiss stock notification" }).click();
  await adjust(1, 2);
  await p
    .locator(".alertList a")
    .filter({ hasText: "M · Black" })
    .getByText("1 left")
    .waitFor({ state: "attached" });
  assert.deepEqual(await p.evaluate(() => window.alertBodies), [
    "Updated name · M · Black · 2 left",
  ]);
  await adjust(5, 1);
  await adjust(2, 2);
  await p.waitForFunction(() => window.alertBodies.length === 2);
  console.log("Dashboard, browser opt-in, deduplication and re-arming passed");
  await p.goto(server.resolvedUrls.local[0] + "product/rose-test");
  await click("L");
  assert(
    await p.getByRole("button", { name: "Black · Sold out" }).isDisabled(),
  );
  await p.getByRole("button", { name: "Pink", exact: true }).click();
  assert(
    await p
      .getByRole("button", { name: "Increase quantity for item" })
      .isDisabled(),
  );
  await p.goto(root + "/products");
  await click("Edit");
  await field("Stock for L · Pink").fill("0");
  await field("Stock for M · Black").fill("0");
  await click("Save product");
  await p.locator(".stockState .sold").waitFor();
  assert.equal(content.products[0].in_stock, false);
  console.log(
    "Connected stock editing, stale update protection and sold out choices passed",
  );
  await click("Edit");
  await click("Remove product");
  await click("Delete product");
  await show("Add your first product");
  await menu("Categories");
  await field("Category name").fill("Sample");
  await click("Add category");
  await show("Category saved.");
  assert.equal(content.categories.length, 2);
  await menu("Inquiries");
  await click("Mark replied");
  await show("Marked as replied.");
  await menu("Settings");
  await field("Delivery fee (Rs.)").fill("200");
  await click("Save settings");
  await show("Settings saved.");
  assert.equal(content.site_settings[0].delivery_fee, 200);
  await check();
  await click("Sign out");
  await show("Store sign in");
  assert.deepEqual(errors, []);
  console.log(
    "Admin gate, denied account, orders, payment, label, photos, toggles, categories, inquiries, settings and logout passed",
  );
} catch (e) {
  console.log(
    p.url(),
    errors,
    (await p.locator("body").innerText()).slice(-550),
  );
  throw e;
} finally {
  await browser.close();
  await server?.close();
  await live?.close();
}
