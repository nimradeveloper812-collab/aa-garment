import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import developmentApi from "./scripts/dev-api.mjs";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    developmentApi(),
    {
      name: "aa-public-key-check",
      configResolved({ env }) {
        const key = env.VITE_SUPABASE_ANON_KEY;
        if (!key || key.startsWith("sb_publishable_")) return;
        if (key.startsWith("eyJ")) {
          try {
            const claims = JSON.parse(
              Buffer.from(key.split(".")[1], "base64url"),
            );
            if (claims.role === "anon") return;
          } catch {
            /* Invalid public key. */
          }
        }
        throw new Error(
          "Use only a Supabase publishable or anon key in VITE_SUPABASE_ANON_KEY.",
        );
      },
    },
  ],
  optimizeDeps: { entries: ["index.html"] },
});
