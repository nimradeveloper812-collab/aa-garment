import { loadEnv } from "vite";
import worker from "../worker.js";

// Run the same handler for local development. Wrangler supplies real rate
// limit bindings on Cloudflare. Only loopback may use these local counters.
function localLimit(limit) {
  let reset = 0,
    count = 0;
  return {
    limit() {
      if (Date.now() >= reset) {
        reset = Date.now() + 60000;
        count = 0;
      }
      return { success: ++count <= limit };
    },
  };
}
export default function developmentApi() {
  return {
    name: "aa-local-worker",
    apply: "serve",
    configureServer(server) {
      if (
        server.config.envFile === false ||
        !server.config.env.VITE_SUPABASE_URL
      )
        return;
      const local = loadEnv(server.config.mode, server.config.envDir, "");
      const env = {
        VITE_SUPABASE_URL: server.config.env.VITE_SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: server.config.env.VITE_SUPABASE_ANON_KEY,
        SUPABASE_SECRET_KEY: local.SUPABASE_SECRET_KEY,
        LOGIN_LIMIT: localLimit(6),
        ORDER_LIMIT: localLimit(12),
        LOOKUP_LIMIT: localLimit(20),
        QUOTE_LIMIT: localLimit(60),
        ASSETS: { fetch: () => new Response(null, { status: 204 }) },
      };
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split("?")[0];
        const admin = path === "/admin" || path.startsWith("/admin/");
        if (!admin && !path.startsWith("/api/")) return next();
        if (
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host) ||
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
            req.socket.remoteAddress,
          )
        ) {
          res.writeHead(403).end();
          return;
        }
        try {
          const request = new Request("http://" + req.headers.host + req.url, {
            headers: req.headers,
            method: req.method,
            ...(req.method === "POST" && { body: req, duplex: "half" }),
          });
          const response = await worker.fetch(request, env);
          for (const [k, v] of response.headers)
            if (k !== "set-cookie") res.setHeader(k, v);
          const cookies = response.headers.getSetCookie();
          if (cookies.length) res.setHeader("set-cookie", cookies);
          if (admin && response.status === 204) return next();
          res.writeHead(response.status);
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.writeHead(500).end();
        }
      });
    },
  };
}
