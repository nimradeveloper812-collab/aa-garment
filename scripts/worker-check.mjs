import worker from "../worker.js";
import assert from "node:assert/strict";
const origin = "https://aa.invalid";
let allowed = false,
  limited = false,
  uploaded,
  placed;
const limiter = { limit: async () => ({ success: !limited }) };
const env = {
  VITE_SUPABASE_URL: "https://project.invalid",
  VITE_SUPABASE_ANON_KEY: "public",
  SUPABASE_SECRET_KEY: "sb_secret_" + "example".repeat(4),
  LOGIN_LIMIT: limiter,
  ORDER_LIMIT: limiter,
  LOOKUP_LIMIT: limiter,
  QUOTE_LIMIT: limiter,
  ASSETS: { fetch: () => new Response("application") },
};
const run = (path, props = {}) =>
  worker.fetch(new Request(origin + path, props), env);
const send = (path, data, extra = {}) =>
  run(path, {
    method: "POST",
    headers: {
      Origin: origin,
      "X-AA-Request": "shop",
      ...(data instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...extra,
    },
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
const real = globalThis.fetch;
try {
  globalThis.fetch = async (url, opts) => {
    const path = new URL(url).pathname;
    assert.equal(opts.redirect, "manual");
    assert.equal(new URL(url).origin, env.VITE_SUPABASE_URL);
    if (path === "/auth/v1/token")
      return Response.json({ access_token: "token", refresh_token: "refresh" });
    if (path === "/auth/v1/logout") return new Response(null, { status: 204 });
    if (path.endsWith("/is_admin")) {
      assert.equal(opts.headers.Authorization, "Bearer token");
      return Response.json(allowed);
    }
    assert.equal(opts.headers.apikey, env.SUPABASE_SECRET_KEY.trim());
    if (path.includes("/payment-screenshots/")) {
      uploaded = path.split("/").at(-1);
      return Response.json({});
    }
    if (path.endsWith("/place_order")) {
      placed = JSON.parse(opts.body);
      return Response.json("AA-000001");
    }
    if (path.endsWith("/track_order")) return Response.json([]);
    if (path.endsWith("/correct_transfer"))
      return new Response(null, { status: 204 });
    if (path.endsWith("/checkout_quote")) return Response.json({ total: 200 });
    throw Error("Unexpected request");
  };
  for (const path of [
    "/admin",
    "/admin/orders",
    "/admin/settings",
    "/admin/payments",
    "/admin/orders/o/print",
  ]) {
    const response = await run(path);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("Location"), "/admin/login");
  }
  assert.equal((await run("/admin/login")).status, 200);
  const login = { email: "test@example.invalid", password: "test-value" };
  assert.equal(
    (await send("/api/login", login, { Origin: "https://other.invalid" }))
      .status,
    403,
  );
  assert.equal((await send("/api/login", login)).status, 403);
  assert.equal((await send("/api/session", {})).status, 401);
  limited = true;
  for (const path of [
    "/api/login",
    "/api/checkout",
    "/api/track",
    "/api/correct",
    "/api/quote",
  ])
    assert.equal((await send(path, {})).status, 429);
  limited = false;
  allowed = true;
  const signed = await send("/api/login", login);
  const cookies = signed.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  for (const c of cookies) assert.match(c, /HttpOnly; Secure; SameSite=Strict/);
  const Cookie = cookies.map((c) => c.split(";")[0]).join("; ");
  assert.deepEqual(await signed.json(), { access_token: "token" });
  assert.equal(
    (await run("/admin/payments", { headers: { Cookie } })).status,
    200,
  );
  assert.equal((await send("/api/session", {}, { Cookie })).status, 200);
  assert.match(
    (await send("/api/logout", {}, { Cookie })).headers.get("set-cookie"),
    /Max-Age=0/,
  );
  const form = new FormData();
  form.append("order", JSON.stringify({ payment_method: "bank" }));
  assert.equal((await send("/api/checkout", form)).status, 400);
  assert.equal(
    (await send("/api/quote", { large: "x".repeat(65537) })).status,
    413,
  );
  const cart = {
    items: [{ product_id: crypto.randomUUID(), size: "M", qty: 1 }],
    payment_method: "bank",
  };
  assert.equal((await send("/api/quote", cart)).status, 200);
  form.set(
    "order",
    JSON.stringify({
      ...cart,
      customer: {
        name: "Buyer",
        phone: "03000000000",
        address: "Test street",
        city: "Karachi",
      },
      expected_quote: { total: 200 },
      transaction_id: "TX-001",
      sender_name: "Buyer",
      sender_number: "03000000000",
      payment_status: "paid",
      screenshot_path: "untrusted",
    }),
  );
  assert.equal((await send("/api/checkout", form)).status, 200);
  assert.equal(placed.payment_status, undefined);
  assert.equal(placed.screenshot_path, null);
  form.set("proof", new File(["bad bytes"], "file.png", { type: "image/png" }));
  assert.equal((await send("/api/checkout", form)).status, 400);
  form.set(
    "proof",
    new File([new Uint8Array(3145729)], "file.png", { type: "image/png" }),
  );
  assert.equal((await send("/api/checkout", form)).status, 400);
  const { readFileSync } = await import("node:fs");
  form.set(
    "proof",
    new File([readFileSync("public/1.jpg")], "sample.jpg", {
      type: "image/jpeg",
    }),
  );
  assert.equal((await send("/api/checkout", form)).status, 200);
  assert.match(uploaded, /^[a-f0-9-]{36}\.jpg$/);
  assert.equal(placed.screenshot_path, uploaded);
  const track = { order_number: "AA-000001", phone: "03000000000" };
  assert.equal(
    (await send("/api/correct", { ...track, new_id: "FIXED-1" })).status,
    200,
  );
  assert.equal((await send("/api/track", track)).status, 200);
  const serviceKey = env.SUPABASE_SECRET_KEY;
  env.SUPABASE_SECRET_KEY = "wrong-setting";
  assert.equal((await send("/api/track", track)).status, 503);
  env.SUPABASE_SECRET_KEY = "  " + serviceKey + "\n";
  assert.equal((await send("/api/track", track)).status, 200);
  for (const status of [401, 403]) {
    globalThis.fetch = async () =>
      Response.json({ message: "private diagnostic" }, { status });
    const blocked = await send("/api/track", track);
    assert.equal(blocked.status, 503);
    assert.doesNotMatch(await blocked.text(), /private diagnostic/);
  }
  console.log(
    "Worker admin protection, cookies, CSRF, throttling, optional proof and private uploads passed",
  );
} finally {
  globalThis.fetch = real;
}
