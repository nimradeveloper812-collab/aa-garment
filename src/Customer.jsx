import { useRef, useState, useEffect, useId } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { variant } from "./lib/variants";
import { OrderSteps, Meta, useShop, Photo, withColour } from "./Store";
import { whatsapp, money } from "./lib/catalog";
import {
  methods,
  paymentLabels,
  enabled,
  getQuote,
  correctTransfer,
  account,
  quote,
  submitOrder,
  mobile,
  track,
  inquire,
} from "./lib/orders";
import "./customer.css";

function Page({
  art,
  step,
  title,
  children,
  wide = false,
  privatePage = false,
}) {
  const { testMode } = useShop();
  return (
    <section className={"customer wrap " + (wide ? "wide" : "")}>
      <Meta title={title} />
      {privatePage && (
        <Helmet>
          <meta name="robots" content="noindex,nofollow" />
        </Helmet>
      )}
      {step != null && <OrderSteps step={step} />}
      {art && (
        <div className="carePhoto">
          <img
            src={
              (location.protocol === "file:" ? "public/" : "/") + art + ".jpg"
            }
            alt=""
          />
        </div>
      )}
      <h1>{title}</h1>
      {testMode && (privatePage || title === "Send an inquiry") && (
        <p className="sample">
          Test mode · Use sample details. No real orders, payments or messages
          are sent.
        </p>
      )}
      {children}
    </section>
  );
}
function useFormAction() {
  const lock = useRef(false),
    alert = useRef(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  function submit(action) {
    return async (e) => {
      e.preventDefault();
      if (lock.current) return;
      lock.current = true;
      const fields = new FormData(e.currentTarget);
      setBusy(true);
      setError("");
      try {
        await action((name) => String(fields.get(name) ?? "").trim());
      } catch (err) {
        setError(
          err instanceof Error &&
            !/fetch|network|sessionStorage/i.test(err.message)
            ? err.message
            : "Please check your connection and browser storage settings.",
        );
      } finally {
        setBusy(false);
        lock.current = false;
      }
    };
  }
  return {
    busy,
    submit,
    error: error ? (
      <p ref={alert} tabIndex={-1} role="alert" className="problem">
        {error}
      </p>
    ) : null,
  };
}
function Field({ label, name, area = false, optional = false, ...props }) {
  const Tag = area ? "textarea" : "input";
  const hintId = useId();
  const hint = {
    phone: "Use a Pakistani mobile number, e.g. 0300 1234567.",
    number: "Find this on your order confirmation, e.g. AA-000123.",
    address: "Include house number, street, area and a nearby landmark.",
  }[name];
  return (
    <div className="field">
      <label htmlFor={hintId + "-control"}>
        {label}
        {optional ? " (optional)" : ""}
      </label>
      <Tag
        id={hintId + "-control"}
        name={name}
        required={!optional}
        aria-describedby={hint ? hintId : undefined}
        {...props}
      />
      {hint && (
        <small id={hintId} className="hint">
          {hint}
        </small>
      )}
    </div>
  );
}
const Phone = () => (
  <Field
    label="Mobile number"
    name="phone"
    type="tel"
    autoComplete="tel"
    placeholder="03XX XXXXXXX"
    maxLength={24}
  />
);
const Name = () => (
  <Field
    label="Full name"
    name="name"
    autoComplete="name"
    minLength={2}
    maxLength={100}
  />
);
function Summary({ summary }) {
  const { products } = useShop();
  return (
    <section className="box summary">
      <h2>Order summary</h2>
      {summary.items.map((x) => (
        <div
          key={JSON.stringify([x.product_id, x.size])}
          className="summaryLine"
        >
          <Photo
            p={withColour(
              products.find((p) => p.id === x.product_id),
              variant(x.size).colour,
            )}
          />
          <div>
            {x.name}
            <small>
              Size {x.size} · Qty {x.qty}
            </small>
          </div>
          <strong>{money(x.amount)}</strong>
        </div>
      ))}
      <div className="row">
        <span>Subtotal</span>
        {money(summary.subtotal)}
      </div>
      <div className="row">
        <span>Delivery</span>
        {summary.fee ? money(summary.fee) : "Free"}
      </div>
      <div className="row grand">
        <span>Total</span>
        {money(summary.total)}
      </div>
    </section>
  );
}
function CopyValue({ title, value, amount = false }) {
  const [label, set] = useState("Copy");
  return (
    <div className="copyRow">
      <div>
        <small>{title}</small>
        <strong>{amount ? money(value) : value}</strong>
      </div>
      <button
        type="button"
        aria-label={"Copy " + title}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(String(value));
            set("Copied");
          } catch {
            set("Select to copy");
          }
        }}
      >
        <span aria-live="polite">{label}</span>
      </button>
    </div>
  );
}
function Payment({ method, choose, total, destination, checking }) {
  const { settings, testMode } = useShop();
  return (
    <section className="box paymentPanel">
      <h2>Payment</h2>
      {Object.entries(methods).map(([m, label]) => {
        const disabled = !enabled(settings, m);
        return (
          <label key={m} className="choice">
            <input
              type="radio"
              name="payment"
              checked={method === m}
              disabled={disabled}
              onChange={() => choose(m)}
            />
            {label}
            {disabled && <small>Unavailable</small>}
          </label>
        );
      })}
      {checking && <p role="status">Checking the total with the shop…</p>}
      {method === "cod" && <small>Pay in cash when your parcel arrives.</small>}
      {method && method !== "cod" && (
        <div key={method} className="transfer">
          {destination && (
            <>
              <p>
                {testMode
                  ? "Practice only. Do not send money."
                  : "Send the exact amount once, then enter the sender details below."}
              </p>
              <div className="account">
                <strong>{destination.institution}</strong>
                <CopyValue title="Account title" value={destination.title} />
                <CopyValue
                  title={method === "bank" ? "IBAN" : "Account number"}
                  value={destination.number}
                />
                <CopyValue title="Amount (PKR)" value={total} amount />
              </div>
            </>
          )}
          <Field
            label="Transaction ID"
            name="tx"
            minLength={3}
            maxLength={100}
            autoComplete="off"
          />
          <Field
            label="Sender name"
            name="sender_name"
            minLength={2}
            maxLength={100}
          />
          <Field
            label="Sender mobile number"
            name="sender_number"
            type="tel"
            placeholder="03XXXXXXXXX"
            maxLength={24}
          />
          <Field
            optional
            label="Payment screenshot"
            name="proof"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.setCustomValidity(
                file && file.size > 3145728 ? "Choose a file up to 3 MB." : "",
              );
            }}
          />
          <small>JPG or PNG · Up to 3 MB</small>
        </div>
      )}
    </section>
  );
}
export function Checkout() {
  const store = useShop(),
    nav = useNavigate();
  const demo = !!store.testMode;
  const [choice, choose] = useState("cod");
  const method = enabled(store.settings, choice)
    ? choice
    : Object.keys(methods).find((m) => enabled(store.settings, m));
  const form = useRef(null);
  const [verification, verify] = useState(null);
  const [revision, retry] = useState(0);
  const { busy, submit, error } = useFormAction();
  const summary = quote(store.cart, store);

  const issue = !summary.items.length
    ? "Your cart is empty."
    : summary.items.some((x) => !x.ok) || summary.items.length > 40
      ? "Review your cart before checkout."
      : summary.fee == null
        ? "Checkout will open when delivery rates are ready."
        : "";
  const quoteKey = JSON.stringify([
    summary,
    method,
    revision,
    demo,
    method && account(store.settings, method),
  ]);
  useEffect(() => {
    if (demo || issue || !method) return;
    let active = true;
    getQuote(summary, method)
      .then((data) => {
        if (active) verify({ key: quoteKey, data });
      })
      .catch((e) => {
        if (active) verify({ key: quoteKey, error: e.message });
      });
    return () => {
      active = false;
    };
  }, [quoteKey, issue]);
  const checked = verification?.key === quoteKey ? verification : null;
  const dest = demo
    ? account(store.settings, method)
    : checked?.data?.destination;
  const ready =
    !!method && (demo || !!checked?.data) && (method === "cod" || !!dest);
  if (issue)
    return (
      <Page title="Checkout" privatePage>
        <p>{issue}</p>
        <Link className="btn mt-4" to="/cart">
          View cart
        </Link>
      </Page>
    );
  async function place(get) {
    if (!ready) throw Error("Please wait for the confirmed amount.");
    const customer = {
      name: get("name"),
      phone: mobile(get("phone")),
      city: get("city"),
      address: get("address"),
      notes: get("notes"),
    };
    if (
      customer.name.length < 2 ||
      customer.city.length < 2 ||
      customer.address.length < 5
    )
      throw Error("Enter your name, city and full street address.");
    const online = method !== "cod";
    const number = await submitOrder({
      testMode: demo,
      customer,
      method,
      verifiedQuote: checked?.data,
      summary,
      tx: online ? get("tx") : null,
      file: online ? form.current.elements.proof.files[0] : null,
      senderName: online ? get("sender_name") : null,
      senderNumber: online ? get("sender_number") : null,
    }).catch((error) => {
      if (/stock|unavailable|order details have changed/i.test(error.message))
        store.refresh();
      throw error;
    });
    store.save([]);
    store.refresh();
    nav("/order-success", {
      replace: true,
      state: { number, method, summary, demo },
    });
  }
  return (
    <Page step={1} title="Checkout" wide privatePage>
      <form ref={form} onSubmit={submit(place)} className="checkoutGrid">
        <div className="mobileQuote">
          <Summary summary={summary} />
        </div>
        <fieldset disabled={busy} className="steps">
          <section className="box">
            <h2>Delivery details</h2>
            <Name />
            <Phone />
            <Field
              label="City"
              name="city"
              autoComplete="address-level2"
              minLength={2}
              maxLength={100}
            />
            <Field
              area
              label="Delivery address"
              name="address"
              placeholder="House, street, area and nearby landmark"
              autoComplete="street-address"
              minLength={5}
              maxLength={500}
            />
            <Field
              area
              optional
              label="Order notes"
              name="notes"
              maxLength={1000}
            />
          </section>
          <Payment
            method={method}
            choose={choose}
            total={summary.total}
            destination={dest}
            checking={!demo && !!method && !checked}
          />
        </fieldset>
        <div className="checkoutSide">
          <Summary summary={summary} />
          {!busy && (
            <Link className="edit" to="/cart">
              Edit cart
            </Link>
          )}
          {!method && (
            <p role="alert">
              Payment methods are currently unavailable. Please contact the
              shop.
            </p>
          )}
          {checked?.error && (
            <p role="alert">
              {checked.error}{" "}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  retry((n) => n + 1);
                  store.refresh();
                }}
              >
                Check again
              </button>
            </p>
          )}
          {error}
          <button
            className="btn w-full"
            disabled={busy || store.busy || !ready}
          >
            {busy
              ? "Placing order…"
              : (demo ? "Place test order" : "Place order") +
                " · " +
                money(summary.total)}
          </button>
        </div>
      </form>
    </Page>
  );
}
export function Success() {
  const { state } = useLocation(),
    { settings, testMode } = useShop();
  const demo = !!testMode;
  if (!state?.number || state.demo !== demo)
    return (
      <Page privatePage title="Order details">
        <Link className="btn" to="/track">
          Track order
        </Link>
      </Page>
    );
  const { number, summary, method } = state;
  const wa = whatsapp(settings);
  const link = wa ? new URL(wa) : null;
  link?.searchParams.set(
    "text",
    "Hello AA Garments! I have a question about order " + number + ".",
  );
  return (
    <Page
      step={2}
      privatePage
      title={demo ? "Test order created" : "Order received"}
    >
      <div className="confirmation">
        <small>Order number</small>
        <strong>{number}</strong>
        <p>Save this number to track your order with your mobile number.</p>
        <p>
          {methods[method]} ·{" "}
          {demo
            ? "Test total " + money(summary.total) + ". No payment is due."
            : method === "cod"
              ? "COD Pending · Pay " + money(summary.total) + " on delivery."
              : "Payment under verification. Please do not pay again."}
        </p>
      </div>
      <Summary summary={summary} />
      <Link className="btn w-full mt-4" to="/track" state={{ number }}>
        Track order
      </Link>
      {link ? (
        <a className="btn outlineBtn w-full mt-3" href={link.href}>
          WhatsApp about {number}
        </a>
      ) : (
        <Link className="edit" to="/inquiry">
          Ask about your order
        </Link>
      )}
    </Page>
  );
}
export function Track() {
  const { state } = useLocation();
  const { testMode } = useShop();
  const [result, set] = useState(null);
  const { busy, submit, error } = useFormAction();
  return (
    <Page art="edit-2" title="Track order" privatePage>
      <form
        className="box"
        onChange={() => set(null)}
        onSubmit={submit(async (get) => {
          set(null);
          const number = get("number").toUpperCase();
          if (!/^AA-[0-9]{6,19}$/.test(number))
            throw Error("Enter the order number in the format AA-000123.");
          const found = await track(number, mobile(get("phone")), testMode);
          if (!found)
            throw Error(
              "No matching order. Check your order number and mobile number.",
            );
          set({ ...found, number, phone: mobile(get("phone")) });
        })}
      >
        <p>
          Enter your order number and the mobile number you used at checkout.
        </p>
        <fieldset disabled={busy}>
          <Field
            label="Order number"
            name="number"
            placeholder="AA-000123"
            defaultValue={state?.number || ""}
            maxLength={22}
          />
          <Phone />
          {error}
          <button className="btn w-full mt-5">
            {busy ? "Checking…" : "Check status"}
          </button>
        </fieldset>
      </form>
      {result && (
        <section className="confirmation" role="status">
          <small>Order status</small>
          <strong className="capitalize">{result.order_status}</strong>
          <div className="trackPayment">
            <small>Payment · {methods[result.payment_method]}</small>
            <strong>{paymentLabels[result.payment_status]}</strong>
            {result.payment_status === "rejected" && (
              <>
                <p>{result.rejection_reason}</p>
                {["new", "confirmed"].includes(result.order_status) && (
                  <Correction
                    result={result}
                    onSuccess={() =>
                      set({ ...result, payment_status: "under_verification" })
                    }
                  />
                )}
              </>
            )}
          </div>
          <p>Tracking number: {result.tracking_number || "Not assigned"}</p>
          <p>Courier status: {result.courier_status || "No update yet"}</p>
        </section>
      )}
    </Page>
  );
}
function Correction({ result, onSuccess }) {
  const { busy, submit, error } = useFormAction();
  return (
    <form
      onSubmit={submit(async (get) => {
        await correctTransfer(result.number, result.phone, get("corrected"));
        onSuccess();
      })}
    >
      <small>Use the ID from your original transfer. Do not pay again.</small>
      <Field
        label="Corrected Transaction ID"
        name="corrected"
        minLength={3}
        maxLength={100}
        autoComplete="off"
      />
      {error}
      <button disabled={busy} className="btn w-full mt-3">
        {busy ? "Sending…" : "Resubmit for verification"}
      </button>
    </form>
  );
}
export function Inquiry() {
  const { categories, products, testMode: demo } = useShop();
  const query = new URLSearchParams(useLocation().search);
  const subject =
    categories.find((c) => c.slug === query.get("collection")) ||
    products.find((p) => p.slug === query.get("style"));
  const [done, set] = useState(false);
  const { busy, error, submit } = useFormAction();
  return (
    <Page art="edit-1" title="Send an inquiry">
      {done ? (
        <div className="box" role="status">
          <h2>{demo ? "Demo complete" : "Inquiry received"}</h2>
          <p>
            {demo
              ? "Your message was not sent."
              : "Thank you. We’ll reply using the details you provided."}
          </p>
          <Link className="edit" to="/shop">
            Back to shop
          </Link>
        </div>
      ) : (
        <form
          className="box"
          onSubmit={submit(async (get) => {
            if (get("website")) return set(true);
            const details = {
              name: get("name"),
              phone: mobile(get("phone")),
              email: get("email") || null,
              message: get("message"),
            };
            if (details.name.length < 2 || details.message.length < 3)
              throw Error("Enter your full name and a message.");
            if (!demo) await inquire(details);
            set(true);
          })}
        >
          <fieldset disabled={busy}>
            <div hidden aria-hidden="true">
              <input name="website" autoComplete="off" tabIndex={-1} />
            </div>
            <Name />
            <Phone />
            <Field
              optional
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
            />
            <Field
              area
              label="Message"
              name="message"
              defaultValue={
                subject ? "I’d like to ask about " + subject.name + ". " : ""
              }
              minLength={3}
              maxLength={2000}
            />
            {error}
            <button className="btn w-full mt-5">
              {busy ? "Sending…" : demo ? "Test inquiry" : "Send inquiry"}
            </button>
          </fieldset>
        </form>
      )}
    </Page>
  );
}
export function Info({ about = false }) {
  const { settings: s } = useShop();
  return (
    <Page
      art={about ? "rose" : "edit-0"}
      title={about ? "About AA Garments" : "Contact us"}
    >
      <section className="box">
        {about ? (
          <>
            <p className="whitespace-pre-line">
              {s.about_text?.trim() ||
                "AA Garments brings together women’s sleepwear, bridal sets and everyday essentials in Pakistan. Browse by category, choose your size and order directly on our website."}
            </p>
            <Link className="btn mt-5" to="/shop">
              Explore the shop
            </Link>
          </>
        ) : (
          <>
            <p>
              Need help with sizing, a payment or an order? Include your order
              number if you have one.
            </p>
            {Object.entries({
              WhatsApp: whatsapp(s),
              Email: s.email ? "mailto:" + s.email : "",
              Instagram: s.instagram_url,
              TikTok: s.tiktok_url,
            }).map(([name, url]) =>
              /^(https?:\/\/|mailto:)/i.test(url) ? (
                <a key={name} className="edit" href={url}>
                  {name === "Email" ? s.email : name}
                </a>
              ) : null,
            )}
            <Link className="btn w-full mt-5" to="/inquiry">
              Send an inquiry
            </Link>
            <Link className="edit" to="/track">
              Track order
            </Link>
          </>
        )}
      </section>
    </Page>
  );
}
