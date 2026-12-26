// Public guest endpoints accept only same-origin POSTs. Owner data is read with
// the owner's short-lived token and Supabase RLS, never the service credential.
const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function fail(status, message) {
  throw new Problem(status, message);
}
function headers(key, token) {
  if (!key) fail(503, "Shop configuration is incomplete.");
  const h = {
    apikey: key,
    "Content-Type": "application/json",
    "User-Agent": "AA-Garments-Worker/1.0",
  };
  if (token || key.startsWith("eyJ"))
    h.Authorization = "Bearer " + (token || key);
  return h;
}
function serverHeaders(env) {
  const key = env.SUPABASE_SECRET_KEY?.trim() || "";
  if (
    !/^sb_secret_[A-Za-z0-9_-]{16,}$/.test(key) &&
    !/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+$/.test(key)
  )
    fail(503, "Shop configuration is incomplete.");
  return headers(key);
}
function endpoint(env, path, options) {
  // Never forward credentials to a redirect. On this Worker compatibility
  // date, manual mode returns 3xx as a non-OK response for the caller.
  return fetch(env.VITE_SUPABASE_URL + path, {
    ...options,
    redirect: "manual",
  });
}
async function rpc(env, name, body) {
  const result = await endpoint(env, "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: serverHeaders(env),
    body: JSON.stringify(body),
  });
  if (!result.ok) {
    if (result.status === 401 || result.status === 403)
      fail(503, "The shop cannot verify payments right now. Contact the shop.");
    const error = await result.json().catch(() => ({}));
    if (error.code === "P0001") fail(400, error.message);
    if (error.code === "42501" || error.code === "PGRST202")
      fail(503, "Payment setup is incomplete. Contact the shop.");
    fail(
      502,
      "Could not confirm the request. Contact the shop before trying again.",
    );
  }
  return result.status === 204 ? null : result.json();
}
const accessName = "__Host-aa-access",
  refreshName = "__Host-aa-refresh";
function cookie(req, key) {
  const field = (req.headers.get("Cookie") || "")
    .split(";")
    .find((p) => p.trim().startsWith(key + "="));
  return field?.trim().slice(key.length + 1);
}
function withCookies(response, session) {
  if (session === undefined) return response;
  for (const [name, value] of [
    [accessName, session?.access_token],
    [refreshName, session?.refresh_token],
  ]) {
    response.headers.append(
      "Set-Cookie",
      name +
        "=" +
        (value || "") +
        "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
        (value ? 28800 : 0),
    );
  }
  return response;
}
async function token(env, grant, body) {
  const response = await endpoint(env, "/auth/v1/token?grant_type=" + grant, {
    method: "POST",
    headers: headers(env.VITE_SUPABASE_ANON_KEY),
    body: JSON.stringify(body),
  });
  if (response.status === 429)
    fail(429, "Too many sign-in attempts. Please wait before trying again.");
  if (response.status >= 500) fail(503, "Sign-in is temporarily unavailable.");
  return response.ok ? response.json() : null;
}
async function membership(env, access) {
  if (!access) return false;
  const res = await endpoint(env, "/rest/v1/rpc/is_admin", {
    method: "POST",
    headers: headers(env.VITE_SUPABASE_ANON_KEY, access),
    body: "{}",
  });
  if (res.status === 401) return false;
  if (res.status === 403 || (res.ok && (await res.json()) !== true))
    fail(403, "This account does not have admin access.");
  if (!res.ok) fail(503, "Unable to verify admin access.");
  return true;
}
async function owner(req, env, credentials) {
  let session,
    access = cookie(req, accessName);
  if (credentials) {
    const { email, password } = credentials;
    if (
      typeof email !== "string" ||
      !email.includes("@") ||
      email.length > 254 ||
      typeof password !== "string" ||
      !password ||
      password.length > 512
    )
      fail(400, "Check your email and password.");
    session = await token(env, "password", { email: email.trim(), password });
  } else {
    if (await membership(env, access)) return { access };
    const refresh_token = cookie(req, refreshName);
    if (refresh_token)
      session = await token(env, "refresh_token", { refresh_token });
  }
  access = session?.access_token;
  if (!(await membership(env, access)))
    fail(
      401,
      credentials ? "Check your email and password." : "Please sign in.",
    );
  return { session, access };
}
const proofRoot = "/storage/v1/object/payment-screenshots/";
async function upload(env, file) {
  if (
    !file ||
    typeof file.arrayBuffer !== "function" ||
    !file.size ||
    file.size > 3145728
  )
    fail(400, "Choose a JPG or PNG up to 3 MB.");
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png =
    file.type === "image/png" &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v);
  const jpg =
    file.type === "image/jpeg" && b[0] === 255 && b[1] === 216 && b[2] === 255;
  if (!png && !jpg) fail(400, "The screenshot must be a JPG or PNG.");
  const path = crypto.randomUUID() + (png ? ".png" : ".jpg");
  const res = await endpoint(env, proofRoot + path, {
    method: "POST",
    headers: {
      ...serverHeaders(env),
      "Content-Type": file.type,
      "x-upsert": "false",
    },
    body: file,
  });
  if (!res.ok)
    fail(502, "Could not upload the screenshot. No order was submitted.");
  return path;
}
function object(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function validateCart(items, method) {
  if (
    !["cod", "bank", "jazzcash", "easypaisa"].includes(method) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 40 ||
    items.some(
      (line) =>
        !object(line) ||
        typeof line.product_id !== "string" ||
        typeof line.size !== "string" ||
        !Number.isInteger(line.qty) ||
        line.qty < 1 ||
        line.qty > 99,
    )
  )
    fail(400, "Check your cart and payment method.");
}
function validId(value) {
  return (
    typeof value === "string" &&
    /^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$/.test(value.trim())
  );
}
async function checkout(env, request) {
  const form = await request
    .formData()
    .catch(() => fail(400, "Invalid order form."));
  const payload = JSON.parse(form.get("order") || "null");
  if (!payload || JSON.stringify(payload).length > 65536)
    fail(400, "Invalid order.");
  const {
    items,
    customer,
    payment_method,
    expected_quote,
    transaction_id,
    sender_name,
    sender_number,
  } = payload;
  validateCart(items, payment_method);
  if (
    !object(expected_quote) ||
    !object(customer) ||
    ["phone", "name", "city", "address"].some(
      (k) => typeof customer[k] !== "string" || !customer[k].trim(),
    ) ||
    !/^03[0-9]{9}$/.test(customer.phone)
  )
    fail(400, "Check your contact details and order total.");
  if (
    payment_method !== "cod" &&
    (!validId(transaction_id) ||
      typeof sender_name !== "string" ||
      sender_name.trim().length < 2 ||
      sender_name.length > 100 ||
      typeof sender_number !== "string" ||
      !/^03[0-9]{9}$/.test(sender_number))
  )
    fail(400, "Check the transaction ID, sender name and mobile number.");
  const file = form.get("proof");
  if (file && payment_method === "cod")
    fail(400, "Cash orders need no payment proof.");
  const screenshot_path = file ? await upload(env, file) : null;
  try {
    const number = await rpc(env, "place_order", {
      items,
      customer,
      payment_method,
      expected_quote,
      transaction_id,
      sender_name,
      sender_number,
      screenshot_path,
    });
    return json({ number });
  } catch (e) {
    // Never delete proof after a timeout. The database may have committed.
    if (screenshot_path && e.status === 400)
      await endpoint(env, proofRoot.slice(0, -1), {
        method: "DELETE",
        headers: serverHeaders(env),
        body: JSON.stringify({ prefixes: [screenshot_path] }),
      }).catch(() => {});
    throw e;
  }
}
const limits = {
  "/api/login": "LOGIN_LIMIT",
  "/api/checkout": "ORDER_LIMIT",
  "/api/quote": "QUOTE_LIMIT",
  "/api/track": "LOOKUP_LIMIT",
  "/api/correct": "LOOKUP_LIMIT",
};
async function api(req, env, url) {
  const p = url.pathname;
  if (req.method !== "POST") fail(405, "POST required.");
  if (
    req.headers.get("origin") !== url.origin ||
    req.headers.get("X-AA-Request") !== "shop"
  )
    fail(403, "Please use the shop directly.");
  if (limits[p]) {
    const key = req.headers.get("CF-Connecting-IP") || "local";
    const result = await env[limits[p]].limit({ key });
    if (!result.success) fail(429, "Too many requests. Please wait a minute.");
  }
  const isOrder = p === "/api/checkout";
  const maxBytes = isOrder ? 3400000 : 65536;
  const size = Number(req.headers.get("content-length") || 0);
  if (size > maxBytes) fail(413, "Request is too large.");
  if (
    !req.headers
      .get("content-type")
      ?.startsWith(isOrder ? "multipart/form-data" : "application/json")
  )
    fail(400, "Invalid request format.");
  // Bound streaming requests too, even when Content-Length is omitted.
  if (!req.body) fail(400, "Missing request.");
  const reader = req.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      reader.cancel().catch(() => {});
      fail(413, "Request is too large.");
    }
    chunks.push(value);
  }
  const input = new Response(new Blob(chunks), {
    headers: { "content-type": req.headers.get("content-type") },
  });
  if (isOrder) return checkout(env, input);
  const body = await input.json();
  if (!body || typeof body !== "object" || Array.isArray(body))
    fail(400, "Invalid request.");
  if (p === "/api/login" || p === "/api/session") {
    const { access, session } = await owner(
      req,
      env,
      p === "/api/login" ? body : null,
    );
    return withCookies(json({ access_token: access }), session);
  }
  if (p === "/api/logout") {
    const access = cookie(req, accessName);
    if (access)
      await endpoint(env, "/auth/v1/logout?scope=local", {
        method: "POST",
        headers: headers(env.VITE_SUPABASE_ANON_KEY, access),
      }).catch(() => {});
    return withCookies(json({ ok: true }), null);
  }
  if (p === "/api/quote") {
    validateCart(body.items, body.payment_method);
    return json(
      await rpc(env, "checkout_quote", {
        items: body.items,
        payment_method: body.payment_method,
      }),
    );
  }
  if (p === "/api/track" || p === "/api/correct") {
    const { order_number, phone, new_id } = body;
    if (
      typeof order_number !== "string" ||
      typeof phone !== "string" ||
      !/^AA-[0-9]{6,19}$/.test(order_number) ||
      !/^03[0-9]{9}$/.test(phone)
    )
      fail(400, "Check the order number and phone.");
    if (p === "/api/correct") {
      if (!validId(new_id)) fail(400, "Enter a valid transaction ID.");
      await rpc(env, "correct_transfer", { order_number, phone, new_id });
      return json({ ok: true });
    }
    const rows = await rpc(env, "track_order", { order_number, phone });
    return json(rows[0] || null);
  }
  fail(404, "Unknown request.");
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const admin = path === "/admin" || path.startsWith("/admin/");
    try {
      if (path === "/api" || path.startsWith("/api/"))
        return await api(req, env, url);
      if (!admin) return env.ASSETS.fetch(req);
      let session;
      if (path !== "/admin/login") ({ session } = await owner(req, env));
      const asset = await env.ASSETS.fetch(
        new Request(url.origin + "/", { headers: { Accept: "text/html" } }),
      );
      const res = new Response(asset.body, asset);
      res.headers.set("Cache-Control", "no-store");
      res.headers.set("Referrer-Policy", "no-referrer");
      res.headers.set(
        "Content-Security-Policy",
        "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
      );
      return withCookies(res, session);
    } catch (e) {
      const status = e.status || (e instanceof SyntaxError ? 400 : 503);
      if (admin && [401, 403].includes(status))
        return new Response(null, {
          status: 302,
          headers: { Location: "/admin/login", "Cache-Control": "no-store" },
        });
      return json(
        {
          error:
            e instanceof Problem
              ? e.message
              : "Request failed. Check your connection and order status before retrying.",
        },
        status,
      );
    }
  },
};
