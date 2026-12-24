import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";
import { demo } from "../lib/catalog";
import { post } from "../lib/requests";
import { methods, paymentLabels } from "../lib/orders";
let token = null;
export async function ownerSession(action, credentials) {
  const response = await post(action, credentials);
  setOwnerToken(response.access_token || null);
}
export function setOwnerToken(value) {
  if (token === value) return;
  token = value;
  if (value) api.realtime.setAuth(value);
  else api.removeAllChannels();
}
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const api =
  !demo && url && key
    ? createClient(url, key, {
        accessToken: async () => token,
      })
    : null;
export async function read(query) {
  const { error, data } = await query;
  if (
    error?.code === "PGRST204" &&
    error.message?.includes("low_stock_threshold")
  )
    throw Error(
      "Changing the alert limit needs a database update. Keep the limit at 3 for now.",
    );
  if (error?.code === "PGRST204" && error.message?.includes("variant_stock"))
    throw Error(
      "Stock tracking needs a database update. Contact the site manager to enable it.",
    );
  if (error?.code === "P0001") throw Error(error.message);
  if (error)
    throw Error(
      error.code === "23505"
        ? "This name or web address is already used."
        : error.code === "23503"
          ? "Move products out of this category first."
          : error.code === "PGRST116"
            ? "This record changed or is missing. Reload before trying again."
            : error.code === "23514"
              ? "Check prices, sizes and order status."
              : "Could not complete the request. Check your connection and admin access.",
    );
  return data;
}
export async function rows(table, sort = "created_at", ascending = false) {
  const all = [];
  while (true) {
    const page = await read(
      api
        .from(table)
        .select("*")
        .order(sort, { ascending })
        .order("id")
        .range(all.length, all.length + 199),
    );
    all.push(...page);
    if (page.length < 200) return all;
  }
}
export function useData(load, key = "") {
  const [state, set] = useState({}),
    [rev, change] = useState(0);
  const reload = useCallback(() => change((n) => n + 1), []);
  useEffect(() => {
    let current = true;
    load()
      .then((data) => {
        if (current) set({ data, key });
      })
      .catch((e) => {
        if (current) set({ error: e.message, key });
      });
    return () => {
      current = false;
    };
  }, [key, rev]);
  return {
    data: state.key === key ? state.data : null,
    reload,
    waiting: state.error ? (
      <p role="alert">
        {state.error} <button onClick={reload}>Retry</button>
      </p>
    ) : (
      <p role="status">Loading…</p>
    ),
  };
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [message, set] = useState(null),
    lock = useRef(false);
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    set(null);
    try {
      const result = await fn();
      if (typeof result === "string") set(<p role="status">{result}</p>);
    } catch (e) {
      set(<p role="alert">{e.message || "Please try again."}</p>);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, run, message, clearMessage: () => set(null) };
}
export function Input({ title, name, type = "text", ...props }) {
  const Tag = type === "area" ? "textarea" : "input";
  return (
    <label>
      {title}
      <Tag name={name} type={Tag === "input" ? type : undefined} {...props} />
    </label>
  );
}
export function nameOf(value) {
  if (Object.hasOwn(methods, value)) return methods[value];
  if (Object.hasOwn(paymentLabels, value)) return paymentLabels[value];
  return value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
}
export const stamp = (t) =>
  new Date(t).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Reach({ phone }) {
  return (
    <div className="tools">
      <a href={"tel:" + phone}>Call {phone}</a>
      <a href={"https://wa.me/" + phone.replace(/^0/, "92")}>WhatsApp</a>
    </div>
  );
}
export function Select({ title, options, empty, ...props }) {
  return (
    <label>
      {title}
      <select {...props}>
        {empty && <option value="">{empty}</option>}
        {options.map((k) => (
          <option key={k} value={k}>
            {nameOf(k)}
          </option>
        ))}
      </select>
    </label>
  );
}
