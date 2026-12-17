import { writeFileSync } from "node:fs";
import { loadEnv } from "vite";
import { createClient } from "@supabase/supabase-js";

const env = loadEnv("production", process.cwd(), "VITE_");
const site = env.VITE_SITE_URL || process.env.RENDER_EXTERNAL_URL;
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (process.env.RENDER && (!url || !key)) {
  throw new Error("Set the two public Supabase variables before deploying.");
}
const rules = ["User-agent: *", "Disallow: /admin", "Disallow: /order-success"];
if (site && url && key) {
  const origin = new URL(site).origin;
  const db = createClient(url, key, {auth:{persistSession:false}});
  const paths = ["/","/shop","/about","/contact","/track","/inquiry"];
  for (const table of ["categories","products"]) {
    for (let start=0; ; start+=500) {
      let q=db.from(table).select("slug").order("slug").range(start,start+499);
      if(table==="products") q=q.eq("is_active",true);
      const {data,error}=await q;
      if(error) throw new Error("Sitemap could not read "+table);
      for(const {slug} of data) paths.push((table==="categories"?"/shop?category=":"/product/")+encodeURIComponent(slug));
      if(data.length<500) break;
    }
  }
  writeFileSync("dist/sitemap.xml",['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map(path=>'<url><loc>'+origin+path+'</loc></url>'),'</urlset>'].join("\n"));
  rules.push("Sitemap: "+origin+"/sitemap.xml");
}
writeFileSync("dist/robots.txt",rules.join("\n")+"\n");
