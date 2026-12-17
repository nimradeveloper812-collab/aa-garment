import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(pathToFileURL("index.html").href);
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  await page.waitForSelector(".hero");
  console.log(
    await page.evaluate(() => [
      document.body.scrollWidth,
      document.images[0].naturalWidth,
    ]),
  );
  await page.getByLabel("WhatsApp", { exact: true }).click();
  await click("Close");
  if ((await page.locator(".categories a").count()) !== 10)
    throw Error("Category count");
  for (const category of ["Winter Nightwear", "Stockings", "Shapewear"]) {
    await page
      .locator(".categories")
      .getByText(category, { exact: true })
      .click();
    await page.waitForSelector(".cards img");
    await page
      .locator(".cards img")
      .first()
      .evaluate((img) => img.decode());
    await page.goBack();
  }
  await click("Shop now");
  await click("Next →");
  await click("← Previous");
  await click("Rose Satin PJ Set");
  await click("Add to cart");
  await page.getByText("Please choose a size first.").waitFor();
  await click("M");
  await click("+");
  await click("Buy now");
  await page.reload();
  await click("Subtotal");
  await page.getByLabel("JazzCash").check();
  await click("Edit cart");
  console.log(await page.locator("main").innerText());
  await click("Remove");
  await page.getByText("Your cart is empty.").waitFor();
  await click("Continue shopping");
  await page.getByLabel("Category", { exact: true }).selectOption("bras");
  await page.getByText("Mauve Everyday Bra").waitFor();
  await page.getByLabel("Category", { exact: true }).selectOption("");
  await page.getByLabel("Sort", { exact: true }).selectOption("low");
  if (
    (await page.locator(".cards h3").first().innerText()) !==
    "Blush Lace Briefs Duo"
  )
    throw Error("Sort failed");
  await page.setViewportSize({ width: 1366, height: 850 });
  const { createServer } = await import("vite");
  const server = await createServer({
    envFile: false,
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        "https://mock.invalid",
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("test"),
    },
  });
  try {
    await server.listen();
    const item = {
      id: 1,
      slug: "test",
      name: "Test PJ",
      sizes: ["L"],
      images: [],
      price: 500,
      in_stock: true,
    };
    await page.route("https://mock.invalid/**", (route) =>
      route.fulfill({
        json: route.request().url().includes("/products?") ? [item] : [],
      }),
    );
    await page.goto(server.resolvedUrls.local[0] + "product/test");
    await click("L");
    await click("Buy now");
    await page.getByLabel("Cart", {exact:true}).click();
    await click("Subtotal");
    item.price = 999;
    await click("Refresh prices and stock");
    await page.getByText(/has a new price/).waitFor();
    item.in_stock = false;
    await click("Refresh prices and stock");
    await page.getByText(/Unavailable in this size/).waitFor();
    console.log("Filters, sorting, simulated price and stock checks passed");
  } finally {
    await server.close();
  }
} finally {
  await browser.close();
}
