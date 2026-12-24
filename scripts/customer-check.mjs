import { chromium } from "playwright-core";
import { createServer } from "vite";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("artwork", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "msedge",
});
const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(6500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const label = (name) => p.getByLabel(name, { exact: true });
const action = (name) =>
  p.locator("main").getByRole("button", { name }).click();
const show = (text) =>
  p.locator("main").getByText(text, { exact: true }).first().waitFor();
const mobile = "03000000000";
async function details() {
  await label("Full name").fill("Test Customer");
  await label("Mobile number").fill(mobile);
  await label("City").fill("Karachi");
  await label("Delivery address").fill("Test Street 42");
}
const openProduct = async (url) => {
  await p.goto(url);
  await action(/^M$/);
  if (url.startsWith("file:")) await action(/^Rose$/);
  await action("Buy now");
  await show("Delivery details");
  await details();
};
const proof = async (tx) => {
  await label("Transaction ID").fill(tx);
  await label("Sender name").fill("Test Sender");
  await label("Sender mobile number").fill(mobile);
  await label("Payment screenshot (optional)").setInputFiles("public/1.jpg");
};
let server;
try {
  const local = pathToFileURL("Preview.html").href + "#";
  await openProduct(local + "/product/rose-satin-pj-set");
  assert.match(await p.locator(".grand:visible").innerText(), /3,490/);
  await label("Mobile number").fill("123");
  await action(/Place test order/);
  await p.getByRole("alert").waitFor();
  await label("Mobile number").fill("+92 300 0000000");
  await action(/Place test order/);
  await show("Test order created");
  await p.reload();
  await show("Test order created");
  await p.locator("main").getByText("Track order").click();
  await label("Mobile number").fill("03000000001");
  await action("Check status");
  await p.getByRole("alert").waitFor();
  await label("Mobile number").fill(mobile);
  await action("Check status");
  await show("new");
  for (const method of ["JazzCash", "Easypaisa", "Bank transfer"]) {
    await openProduct(local + "/product/rose-satin-pj-set");
    await label(method).check();
    await proof("DEMO123");
    if (method === "JazzCash") {
      await p.screenshot({
        path: "artwork/checkout-mobile.jpg",
        fullPage: true,
      });
      assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
      await label("Payment screenshot (optional)").setInputFiles({
        name: "large.png",
        mimeType: "image/png",
        buffer: Buffer.alloc(3145729),
      });
      await action(/Place test order/);
      assert.equal(
        await label("Payment screenshot (optional)").evaluate(
          (e) => e.validity.valid,
        ),
        false,
      );
      await proof("DEMO123");
    } else if (method === "Easypaisa") {
      await label("Payment screenshot (optional)").setInputFiles([]);
    }
    await action(/Place test order/);
    await show("Test order created");
  }
  await openProduct(local + "/product/rose-satin-pj-set");
  await label("JazzCash").check();
  await proof("demo123");
  await action(/Place test order/);
  await show(
    "This transaction ID has already been used for this payment method.",
  );
  console.log(
    "Demo COD, tracking match, mobile width, all online methods, file size and duplicate transaction checks passed",
  );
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
  const root = server.resolvedUrls.local[0];
  const product = {
    id: "12345678-1234-4000-8000-123456789012",
    name: "Sample set",
    slug: "sample",
    images: [],
    sizes: ["M"],
    price: 2000,
    sale_price: 1500,
    in_stock: true,
  };
  const settings = {
    delivery_fee: 250,
    cod_enabled: true,
    jazzcash_enabled: true,
    whatsapp_number: "03000000000",
    about_text: "Welcome to our test store.",
  };
  const calls = [];
  await p.route("https://mock.invalid/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (req.method() === "POST") calls.push([path, req.postDataJSON()]);
    return route.fulfill({
      json: path.endsWith("/products")
        ? [product]
        : path.endsWith("/site_settings")
          ? settings
          : [],
    });
  });
  await p.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (path === "/api/checkout") {
      const form = await new Response(req.postDataBuffer(), {
        headers: { "Content-Type": req.headers()["content-type"] },
      }).formData();
      calls.push([
        path,
        JSON.parse(form.get("order")),
        form.get("proof")?.type,
      ]);
      return route.fulfill({ json: { number: "AA-000123" } });
    }
    const data = req.postDataJSON();
    if (path === "/api/quote")
      return route.fulfill({
        json: {
          lines: [
            { product_id: product.id, size: "M", qty: 1, unit_price: 1500 },
          ],
          subtotal: 1500,
          fee: 250,
          total: 1750,
          destination:
            data.payment_method === "cod"
              ? null
              : { institution: "JazzCash", title: "Sample", number: "DEMO" },
        },
      });
    calls.push([path, data]);
    if (path === "/api/track")
      return route.fulfill({
        json: {
          order_status: "new",
          payment_status: "rejected",
          payment_method: "jazzcash",
          rejection_reason: "Wrong reference",
        },
      });
    return route.fulfill({ json: { ok: true } });
  });
  await p.setViewportSize({ width: 1366, height: 880 });
  await openProduct(root + "product/sample");
  await label("JazzCash").check();
  await proof("TXN456");
  await p.getByRole("button", { name: "Copy Amount (PKR)" }).waitFor();
  await p.waitForFunction(
    () => !document.querySelector(".checkoutSide button.btn").disabled,
  );
  await p.screenshot({ path: "artwork/checkout-desktop.jpg", fullPage: true });
  await p
    .locator("main")
    .getByRole("button", { name: /Place order/ })
    .evaluate((b) => {
      b.click();
      b.click();
    });
  await show("Order received");
  assert.equal(calls.length, 1);
  const [order] = calls;
  assert.equal(order[0], "/api/checkout");
  assert.equal(order[2], "image/jpeg");
  assert.equal(order[1].sender_name, "Test Sender");
  assert.deepEqual(order[1].items, [
    { product_id: product.id, size: "M", qty: 1 },
  ]);
  assert.ok(
    (await p.locator('main a[href*="wa.me"]').getAttribute("href")).includes(
      "AA-000123",
    ),
  );
  await p.locator("main").getByText("Track order").click();
  await label("Mobile number").fill(mobile);
  await action("Check status");
  await show("Wrong reference");
  assert.deepEqual(calls.at(-1)[1], {
    order_number: "AA-000123",
    phone: mobile,
  });
  await label("Corrected Transaction ID").fill("NEW-123");
  await action("Resubmit for verification");
  await show("Under Verification");
  assert.equal(calls.at(-1)[1].new_id, "NEW-123");
  await p.goto(root + "about");
  await show(settings.about_text);
  await p.goto(root + "contact");
  await p.locator("main").getByText("Send an inquiry").click();
  await label("Full name").fill("Test Buyer");
  await label("Mobile number").fill(mobile);
  await label("Message").fill("Sample inquiry");
  await action("Send inquiry");
  await show("Inquiry received");
  assert.deepEqual(calls.at(-1), [
    "/rest/v1/inquiries",
    {
      name: "Test Buyer",
      phone: mobile,
      email: null,
      message: "Sample inquiry",
    },
  ]);
  assert.deepEqual(errors, []);
  console.log(
    "Simulated Supabase upload order, double submit, payloads, success link, tracking, about, contact and inquiry passed",
  );
} catch (e) {
  console.log(
    p.url(),
    errors,
    (await p.locator("body").innerText()).slice(-700),
  );
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
