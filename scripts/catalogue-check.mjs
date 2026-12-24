import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "msedge",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 880 } });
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
  await lab("Add photos").setInputFiles(["public/rose.jpg", "public/1.jpg"]);
  await el(".photoTile").nth(1).waitFor();
  await role("Set cover").click();
  await role("Move photo 2 earlier").click();
  await role("Remove photo 2").click();
  await role("Undo last photo change").click();
  await lab("Replace photo 1").setInputFiles("public/collection-tops.jpg");
  await page.waitForFunction(
    () => !document.querySelector("form.productEditor>fieldset").disabled,
  );
  await width();
  await role("Photos").click();
  await el(".publishOptions input").nth(1).check();
  await role("Save product").click();
  await el(".saveNotice").waitFor();
  let sample = (await stored()).products[0];
  assert.equal(sample.images.length, 2);
  assert(sample.images.every((i) => i.startsWith("data:image/")));
  assert.equal(sample.sizes.length, 6);
  assert(sample.sizes.includes("4XL · Deep Blue"));
  await go("product/ocean-dress");
  await el(".gallery img")
    .first()
    .evaluate((i) => i.decode());
  assert.equal(await el(".thumb").count(), 2);
  await role("4XL").click();
  await role("Deep Blue").click();
  await role("Add to cart").click();
  await el("dialog.receipt").waitFor();
  assert((await el("dialog.receipt").innerText()).includes("4XL · Deep Blue"));
  await page.keyboard.press("Escape");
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
  console.log(
    "Hide, save, reload, bra sizes, availability and hidden by default passed",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
