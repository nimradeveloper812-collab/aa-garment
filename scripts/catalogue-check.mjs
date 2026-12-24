import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "msedge",
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 880 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function go(route) {
    await page.goto(
      pathToFileURL(process.cwd() + "/Preview.html").href + "#/" + route,
    );
    await page.waitForSelector(
      route.startsWith("admin") ? ".owner .work" : "main",
    );
  }
  const role = (name) => page.getByRole("button", { name, exact: true }),
    el = (s) => page.locator(s),
    lab = (x) => page.getByLabel(x, { exact: true });
  const stored = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("aa-preview-catalogue-1")),
    );
  const width = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      page.url(),
    );
  await page.goto(pathToFileURL(process.cwd() + "/Admin Preview.html").href);
  await el(".stockItem").first().waitFor();
  await width();
  assert.equal(await el(".wa").count(), 0);
  await role("Next").click();
  await el(".stockPager").getByText(/13/).waitFor();
  await role("Previous").click();
  await el(".stockPager").getByText(/1–12/).waitFor();
  await lab("Find a product").fill("crystal cobalt 36C");
  await page.waitForFunction(
    () => document.querySelectorAll(".stockItem").length === 1,
  );
  assert.equal(await el(".stockItem").count(), 1);
  await el(".stockActions button").click();
  await lab("Regular price (Rs.)").fill("2000");
  await lab("Sale price (Rs.)").fill("2100");
  await role("Save changes").click();
  await el(".quickEditBox [role=alert]").waitFor();
  assert.equal(await stored(), null);
  await lab("Sale price (Rs.)").fill("1250");
  await role("Save changes").click();
  await el(".saveNotice").waitFor();
  await el(".itemPrice").filter({ hasText: "1,250" }).waitFor();
  assert((await el(".itemPrice").innerText()).includes("1,250"));
  console.log("Search, pagination and price validation passed");
  await el(".stockActions a").click();
  await el(".productEditor").waitFor();
  await role("Sizes & colours").click();
  await el(".availability summary").click();
  await role("36C · Cobalt").click();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  assert.equal(await el(".stockItem").count(), 1);
  await go("product/crystal-strap-bra-set");
  await role("36").click();
  await role("C").click();
  assert(await role("Cobalt").isDisabled());
  await role("Select Cobalt").click();
  assert.equal(await el("[data-option=colour] [aria-pressed=true]").count(), 0);
  assert.equal(await role("36").getAttribute("aria-pressed"), "true");
  await role("White").click();
  assert(
    (await el(".gallery .enlarge img").getAttribute("src")).endsWith(
      "-white.jpg",
    ),
  );
  assert((await el(".detail .price").innerText()).includes("1,250"));
  console.log("Price and exact options visible in store");
  await go("admin/products");
  await el(".inventoryHeading a").click();
  await lab("Product name").fill("Ocean Dress");
  await role("+ New category").click();
  await lab("New category name").fill("Dresses");
  await role("Save category").click();
  await page.waitForFunction(
    () =>
      document.querySelector("[name=category] option:checked")?.textContent ===
      "Dresses",
  );
  await lab("Regular price (Rs.)").fill("3000");
  await role("Save product").click();
  await el(".editorFooter [role=alert]").waitFor();
  await role("M").click();
  await role("L").click();
  await lab("Other sizes").fill("4XL");
  await role("Add sizes").click();
  await role("Navy").click();
  await lab("Other colours").fill("Deep Blue");
  await lab("Other colours").press("Enter");
  await lab("Add photo for Navy").setInputFiles("public/rose.jpg");
  await el(".photoTile").first().waitFor();
  await lab("Add photos").setInputFiles("public/1.jpg");
  await el(".photoTile").nth(1).waitFor();
  const assignment = (n) => lab("Colour for photo " + n);
  assert.equal(await assignment(1).inputValue(), "Navy");
  await assignment(2).selectOption("Navy");
  assert.equal(await assignment(1).inputValue(), "");
  await assignment(2).selectOption("Deep Blue");
  await assignment(1).selectOption("Navy");
  await role("Set cover").click();
  assert.equal(await assignment(1).inputValue(), "Deep Blue");
  await role("Move photo 2 earlier").click();
  await role("Remove photo 2").click();
  await role("Undo last photo change").click();
  await lab("Replace photo 1").setInputFiles("public/collection-tops.jpg");
  await page.waitForFunction(
    () => !document.querySelector("form.productEditor>fieldset").disabled,
  );
  await width();
  await role("Photos").click();
  assert.equal(await el(".editorFooter [role=alert]").count(), 0);
  assert.equal(await assignment(1).inputValue(), "Navy");
  assert.equal(await assignment(2).inputValue(), "Deep Blue");
  await el(".publishOptions input").nth(1).check();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  let sample = (await stored()).products[0];
  assert.equal(sample.images.length, 2);
  assert(sample.images.every((i) => i.startsWith("data:image/")));
  assert.equal(sample.sizes.length, 6);
  assert(sample.sizes.includes("4XL · Deep Blue"));
  await go("admin/products/" + sample.id);
  await page.reload();
  assert.equal(await assignment(1).inputValue(), "Navy");
  assert.equal(await assignment(2).inputValue(), "Deep Blue");
  const navy = await el(".photoTile img").first().getAttribute("src");
  const blue = await el(".photoTile img").nth(1).getAttribute("src");
  assert(navy !== blue);
  await go("product/ocean-dress");
  await el(".gallery img")
    .first()
    .evaluate((i) => i.decode());
  assert.equal(await el(".thumb").count(), 2);
  await role("4XL").click();
  const currentImage = () => el(".enlarge img").getAttribute("src");
  await role("Navy").click();
  assert((await currentImage()) === navy);
  await role("Deep Blue").click();
  assert((await currentImage()) === blue);
  await role("View Deep Blue photo").click();
  assert((await el(".viewer img").getAttribute("src")) === blue);
  await page.keyboard.press("Escape");
  await role("Add to cart").click();
  await el("dialog.receipt").waitFor();
  assert((await el("dialog.receipt").innerText()).includes("4XL · Deep Blue"));
  assert((await el("dialog.receipt img").getAttribute("src")) === blue);
  await page.keyboard.press("Escape");
  await go("cart");
  assert((await el("main img.photo").first().getAttribute("src")) === blue);
  await go("checkout");
  assert(
    (await el(".mobileQuote img.photo").first().getAttribute("src")) === blue,
  );
  await go("shop?q=ocean+dress");
  await el(".quickAdd").click();
  await role("Deep Blue").click();
  assert((await el(".quickShop .detail > img").getAttribute("src")) === blue);
  await page.keyboard.press("Escape");
  console.log(
    "Colour links persisted across reload, gallery, zoom, quick shop, receipt, cart and checkout",
  );
  console.log(
    "Added category and product, custom sizes and colours, photos, reorder, replace, undo and storefront cart passed",
  );

  await go("admin/products");
  await lab("Filter by category").selectOption({ label: "Dresses" });
  await el(".stockActions button").first().click();
  await el(".publishOptions input").nth(1).uncheck();
  await role("Save changes").click();
  await el(".stockState .hiddenItem").first().waitFor();
  await page.reload();
  await el(".stockState .hiddenItem").first().waitFor();
  await go("shop?q=ocean+dress");
  assert.equal(await el(".styleCard").count(), 0);
  await go("admin/products/new");
  await el("[name=category]").selectOption({ label: "Bras" });
  await lab("Product name").fill("Test bra");
  await lab("Regular price (Rs.)").fill("1700");
  for (const v of ["32", "36", "A", "DD", "Black", "Blush"])
    await role(v).click();
  await el(".availability summary").click();
  await role("36DD · Black").click();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  sample = (await stored()).products[0];
  assert.equal(sample.sizes.length, 7);
  assert(!sample.sizes.includes("36DD · Black"));
  assert(!sample.is_active);
  await go("admin/products/" + sample.id);
  await lab("Add photo for Black").setInputFiles("public/1.jpg");
  await el(".photoTile").first().waitFor();
  await lab("Add photos").setInputFiles("public/rose.jpg");
  await el(".photoTile").nth(1).waitFor();
  await el(".publishOptions input").nth(1).check();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  await go("product/test-bra");
  await role("Black").click();
  const blackPhoto = await currentImage();
  await role("Blush").click();
  assert((await currentImage()) !== blackPhoto);
  assert(await el(".fallbackNote").isVisible());
  await role("Black").click();
  await role("View photo 2").click();
  await role("Black").click();
  assert((await currentImage()) === blackPhoto);
  await go("admin/products/" + sample.id);
  await role("Black").click();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  assert(
    (await stored()).products[0].images.every(
      (src) => !src.includes("#aa-colour="),
    ),
  );
  console.log("General photos and removing a colour passed");
  console.log(
    "Hide, save, reload, bra sizes, availability and hidden by default passed",
  );
  await go("cart");
  await el(".line button[aria-label^='Remove ']").first().click();
  await go("admin/products/" + sample.id);
  await page.getByLabel(/Track stock by size/).check();
  await lab("Quantity for all shown options").fill("1");
  await role("Set all (4)").click();
  await lab("Stock for 32A · Blush").fill("2");
  for (const fit of ["32DD", "36A", "36DD"])
    await lab("Stock for " + fit + " · Blush").fill("0");
  assert.match(await el(".stockSummary").innerText(), /2 units/);
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  await page.reload();
  await el(".stockItem").first().waitFor();
  const quickStock = async () => {
    await go("admin/products");
    await lab("Find a product").fill("Test bra");
    await el(".stockActions button").click();
    await el(".stockSummary").waitFor();
  };
  await quickStock();
  assert.equal(await lab("Stock for 32A · Blush").inputValue(), "2");
  await lab("Stock for 36A · Blush").fill("1");
  await width();
  await role("Save changes").click();
  await el(".saveNotice").waitFor();
  const place = async () => {
    await el("[name=name]").fill("Test Buyer");
    await el("[name=phone]").fill("03000000000");
    await el("[name=city]").fill("Lahore");
    await el("[name=address]").fill("Test Street 1");
    await page.getByRole("button", { name: /Place test order/ }).click();
    await page.waitForURL("**/order-success");
  };
  await go("product/test-bra");
  await role("32").click();
  await role("A").click();
  assert(await role("DD · Sold out").isDisabled());
  await role("Increase quantity for item").click();
  assert(await role("Increase quantity for item").isDisabled());
  await role("Add to cart").click();
  await el("dialog.receipt").waitFor();
  await page.keyboard.press("Escape");
  assert(await role("Add to cart").isDisabled());
  assert.equal((await stored()).products[0].variant_stock["32A · Blush"], 2);
  await go("cart");
  assert(await el(".qty button").last().isDisabled());
  await go("checkout");
  await place();
  let updated = (await stored()).products[0];
  assert.equal(updated.variant_stock["32A · Blush"], 0);
  assert.equal(updated.in_stock, true);
  await go("product/test-bra");
  assert(await role("32 · Sold out").isDisabled());
  await role("36").click();
  await role("A").click();
  assert(await role("Increase quantity for item").isDisabled());
  await role("Buy now").click();
  await place();
  await go("product/test-bra");
  await el(".detail").getByText("Sold out", { exact: true }).waitFor();
  assert.equal(await role("Buy now").count(), 0);
  assert.equal((await stored()).products[0].in_stock, false);
  await quickStock();
  await lab("Stock for 32A · Blush").fill("1");
  await role("Save changes").click();
  await el(".saveNotice").waitFor();
  assert.equal((await stored()).products[0].in_stock, true);
  console.log(
    "Per-option stock, cart limits, checkout, automatic sellout and restocking passed",
  );
  await el(".stockToast").waitFor();
  await role("Dismiss stock notification").click();
  await role("Stock alerts, 1 low").click();
  assert.match(await el(".alertList").innerText(), /32A · Blush/);
  await el(".alertList a").click();
  await lab("Stock for 32A · Blush").waitFor();
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.stockOption),
    "32A · Blush",
  );
  assert.equal(await lab("Low stock alert").inputValue(), "3");
  await lab("Stock for 32A · Blush").fill("4");
  await lab("Stock for 36A · Blush").fill("6");
  await lab("Low stock alert").fill("2");
  await role("Save product").click();
  await role("Stock alerts, 0 low").waitFor();
  await quickStock();
  assert.equal(await lab("Low stock alert").inputValue(), "2");
  await role("Cancel").click();
  // Sell two units in a second tab. The owner should see an alert without a reload.
  const shopper = await context.newPage();
  shopper.setDefaultTimeout(6000);
  await shopper.goto(
    pathToFileURL(process.cwd() + "/Preview.html").href + "#/product/test-bra",
  );
  for (const name of ["32", "A", "Increase quantity for item", "Buy now"])
    await shopper.getByRole("button", { name, exact: true }).click();
  for (const [field, value] of Object.entries({
    name: "Second buyer",
    phone: "03000000000",
    city: "Lahore",
    address: "Test Street 2",
  }))
    await shopper.locator("[name=" + field + "]").fill(value);
  await shopper.getByRole("button", { name: /Place test order/ }).click();
  await shopper.waitForURL("**/order-success");
  await el(".stockToast").waitFor();
  assert.match(
    await el(".stockToast").innerText(),
    /Test bra · 32A · Blush · 2 left/,
  );
  await shopper.close();
  await role("Dismiss stock notification").click();
  await el(".stockViews button").filter({ hasText: "Low stock" }).click();
  assert.equal(await el(".stockItem").count(), 1);
  await el(".stockActions button").click();
  await lab("Low stock alert").fill("0");
  await role("Save changes").click();
  await role("Stock alerts, 0 low").waitFor();
  assert.equal(await el(".stockItem").count(), 0);
  assert.equal((await stored()).products[0].low_stock_threshold, 0);
  await width();
  console.log(
    "Per-product alerts, cross-tab order, exact option navigation, filter and opt-out passed",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
