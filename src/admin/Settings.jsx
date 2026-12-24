import { methods } from "../lib/orders";
import { useState } from "react";
import {
  api,
  read,
  rows,
  useData,
  useAction,
  Input,
  Reach,
  stamp,
  nameOf,
} from "./common";
const groups = [
  ["Delivery", ["delivery_fee", "free_delivery_above"]],
  [
    "Store details",
    [
      "whatsapp_number",
      "whatsapp_default_message",
      "email",
      "instagram_url",
      "tiktok_url",
      "about_text",
    ],
  ],
  ["JazzCash", ["jazzcash_number", "jazzcash_title"]],
  ["Easypaisa", ["easypaisa_number", "easypaisa_title"]],
  ["Bank transfer", ["bank_name", "iban", "bank_title"]],
  [
    "Private courier details",
    [
      "shipper_name",
      "shipper_phone",
      "pickup_address",
      "default_parcel_weight",
    ],
  ],
];
const titles = {
  delivery_fee: "Delivery fee (Rs.)",
  free_delivery_above: "Free delivery from (Rs.)",
  iban: "IBAN",
  bank_title: "Bank account title",
  whatsapp_number: "WhatsApp number",
  whatsapp_default_message: "WhatsApp greeting",
  instagram_url: "Instagram link",
  tiktok_url: "TikTok link",
  default_parcel_weight: "Parcel weight (kg)",
  jazzcash_number: "JazzCash number",
  jazzcash_title: "JazzCash account title",
  easypaisa_number: "Easypaisa number",
  easypaisa_title: "Easypaisa account title",
};
function fieldType(k) {
  if (k === "email") return { type: "email" };
  if (k.endsWith("_url"))
    return {
      type: "url",
      pattern: "https://.+",
      placeholder: "https://",
      title: "Use a full https link",
    };
  if (k.endsWith("_number") || k === "shipper_phone")
    return { type: "tel", placeholder: "03XX XXXXXXX" };
  if (["about_text", "pickup_address", "whatsapp_default_message"].includes(k))
    return { type: "area" };
  if (k === "default_parcel_weight")
    return { type: "number", min: 0.001, step: 0.001 };
  if (["delivery_fee", "free_delivery_above"].includes(k))
    return { type: "number", min: 0, step: 0.01 };
  return {};
}
export function Settings() {
  const { data, waiting } = useData(() =>
    read(api.from("site_settings").select("*").eq("id", 1).single()),
  );
  const { run, busy, message } = useAction();
  if (!data) return waiting;
  function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const values = Object.fromEntries(
        Object.keys(methods).map((m) => [
          m + "_enabled",
          f.has(m + "_enabled"),
        ]),
      );
      for (const [group, fields] of groups) {
        for (const k of fields) {
          const val = f.get(k).trim();
          values[k] = !val
            ? null
            : fieldType(k).type === "number"
              ? Number(val)
              : val;
          if (
            fieldType(k).type === "tel" &&
            val &&
            !/^(03\d{9}|\+?\d{10,15})$/.test(val.replace(/[ ()-]/g, ""))
          )
            throw Error("Check " + (titles[k] || nameOf(k)) + ".");
        }
        if (
          ["JazzCash", "Easypaisa", "Bank transfer"].includes(group) &&
          values[
            Object.keys(methods).find((k) => methods[k] === group) + "_enabled"
          ] &&
          !fields.every((k) => values[k])
        )
          throw Error(
            "Fill all " + group + " fields or switch this method off.",
          );
      }
      if (
        !confirm(
          "Save these settings? Customers will see the updated payment and shop details.",
        )
      )
        return;
      await read(
        api
          .from("site_settings")
          .update(values)
          .eq("id", 1)
          .select("id")
          .single(),
      );
      return "Settings saved.";
    });
  }
  return (
    <>
      <h1>Settings</h1>
      <p>
        Leave delivery fee blank to pause checkout. Enter 0 for free delivery.
        Switch off a payment method to keep its details for later.
      </p>
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <section className="panel methodSettings">
            <h2>Payment methods</h2>
            <small>Choose which options customers can use at checkout.</small>
            <div>
              {Object.entries(methods).map(([key, title]) => (
                <label key={key} className="check">
                  <input
                    type="checkbox"
                    name={key + "_enabled"}
                    defaultChecked={data[key + "_enabled"] ?? key === "cod"}
                  />
                  {title}
                </label>
              ))}
            </div>
          </section>
          <div className="fields">
            {groups.map(([group, keys]) => (
              <section className="panel" key={group}>
                <h2>{group}</h2>
                {group === "Private courier details" ? (
                  <small>
                    Only visible to the store admin. Never enter API keys here.
                  </small>
                ) : (
                  <small>Visible to customers</small>
                )}
                {keys.map((k) => (
                  <Input
                    key={k}
                    {...fieldType(k)}
                    title={titles[k] || nameOf(k)}
                    name={k}
                    defaultValue={data[k] ?? ""}
                  />
                ))}
              </section>
            ))}
          </div>
          <button className="primary">
            {busy ? "Saving…" : "Save settings"}
          </button>
          {message}
        </fieldset>
      </form>
    </>
  );
}
export function Inquiries() {
  const { data, waiting, reload } = useData(() => rows("inquiries"));
  const [filter, F] = useState("new");
  const { run, busy, message } = useAction();
  const list = data?.filter((i) => !filter || i.status === filter);
  return (
    <>
      <div className="tools">
        <h1>Inquiries</h1>
        <button onClick={reload}>Refresh</button>
      </div>
      <div className="tools">
        {["new", "replied", ""].map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => F(k)}>
            {k ? nameOf(k) : "All"}
          </button>
        ))}
      </div>
      {message}
      {!data ? (
        waiting
      ) : !list.length ? (
        <p className="panel">No messages here yet.</p>
      ) : (
        list.map((i) => (
          <section className="panel" key={i.id}>
            <h2>{i.name}</h2>
            <small>
              {stamp(i.created_at)} · {nameOf(i.status)}
            </small>
            <p className="whitespace-pre-wrap">{i.message}</p>
            <Reach phone={i.phone} />
            <div className="tools">
              {i.email && (
                <a href={"mailto:" + encodeURIComponent(i.email)}>
                  Email {i.email}
                </a>
              )}
              {i.status === "new" && (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    run(async () => {
                      await read(
                        api
                          .from("inquiries")
                          .update({ status: "replied" })
                          .eq("id", i.id)
                          .select("id")
                          .single(),
                      );
                      reload();
                      return "Marked as replied.";
                    })
                  }
                >
                  Mark replied
                </button>
              )}
            </div>
          </section>
        ))
      )}
    </>
  );
}
