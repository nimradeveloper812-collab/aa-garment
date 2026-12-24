import { StockSummary, useInventory } from "./StockAlerts";
import { Icon } from "../Store";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  api,
  read,
  stamp,
  nameOf,
  Reach,
  Input,
  Select,
  useData,
  useAction,
} from "./common";
import { money } from "../lib/catalog";
import { methods } from "../lib/orders";
const statuses = [
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];
const payments = ["cod", "awaiting_verification", "verified", "rejected"];
const unique = [
  "id",
  "order_number",
  "customer_name",
  "city",
  "total",
  "payment_status",
  "payment_method",
  "order_status",
  "created_at",
].join(",");
const metrics = [
  ["New orders", "order_status", "new"],
  ["Review payments", "payment_status", "awaiting_verification"],
  ["To ship", "order_status", "confirmed"],
  ["Shipped", "order_status", "shipped"],
  ["Delivered", "order_status", "delivered"],
  ["New inquiries", "status", "new"],
];
function OrderRows({ list }) {
  return list.length ? (
    list.map((o) => (
      <Link key={o.id} className="panel orderRow" to={"/admin/orders/" + o.id}>
        <div>
          <b>{o.order_number}</b>
          <span className="buyer">{o.customer_name}</span>
          <small>
            {o.city} · {stamp(o.created_at)}
          </small>
        </div>
        <div className="orderAmount">
          <strong>{money(o.total)}</strong>
          <small>{methods[o.payment_method]}</small>
          {o.payment_method !== "cod" && (
            <small>{nameOf(o.payment_status)}</small>
          )}
        </div>
        <span className={"statePill " + o.order_status}>
          {nameOf(o.order_status)}
        </span>
        <Icon name="arrow" />
      </Link>
    ))
  ) : (
    <div className="panel noOrders">
      <Icon name="bag" />
      <b>No orders here yet</b>
      <small>New orders will appear here when customers check out.</small>
    </div>
  );
}
async function overview() {
  const counts = await Promise.all(
    metrics.map(async ([, column, value]) => {
      const { count, error } = await api
        .from(column === "status" ? "inquiries" : "orders")
        .select("id", { count: "exact", head: true })
        .eq(column, value);
      if (error) throw Error("Could not load counts.");
      return count;
    }),
  );
  const list = await read(
    api
      .from("orders")
      .select(unique)
      .eq("order_status", "new")
      .order("created_at", { ascending: false })
      .limit(6),
  );
  return { counts, list };
}
export function Dashboard() {
  const { data, waiting, reload } = useData(overview);
  const { reload: refreshStock } = useInventory();
  const [live, set] = useState(false);
  useEffect(() => {
    const channel = api
      .channel("owner-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        reload,
      )
      .subscribe((s) => {
        set(s === "SUBSCRIBED");
        if (s === "SUBSCRIBED") reload();
      });
    const timer = setInterval(reload, 60000);
    return () => {
      clearInterval(timer);
      api.removeChannel(channel);
    };
  }, []);
  return (
    <>
      <div className="tools">
        <h1>Store overview</h1>
        <Link className="primary" to="/admin/products/new">
          <Icon name="plus" />
          Add product
        </Link>
        <button
          onClick={() => {
            reload();
            refreshStock();
          }}
        >
          Refresh
        </button>
      </div>
      <small>
        {live ? "● Live order updates" : "Refreshing every minute"} · Pakistan
        time
      </small>
      <StockSummary />
      {!data ? (
        waiting
      ) : (
        <>
          <div className="catalogueShortcuts">
            <Link to="/admin/products">
              <Icon name="tag" />
              <span>
                <strong>Manage products</strong>
                <small>Change prices, photos, sizes and colours</small>
              </span>
              <Icon name="arrow" />
            </Link>
            <Link to="/admin/categories">
              <Icon name="layers" />
              <span>
                <strong>Manage categories</strong>
                <small>Organise your shop menu</small>
              </span>
              <Icon name="arrow" />
            </Link>
          </div>
          <details className="deskGuide">
            <summary>How do I manage my store?</summary>
            <div>
              <Link to="/admin/categories">
                <strong>1. Create a category</strong>
                <span>Group products under names like Pyjamas or Bras.</span>
              </Link>
              <Link to="/admin/products/new">
                <strong>2. Add your products</strong>
                <span>
                  Set a price, choose sizes and add photos. Tick “Show in shop”
                  to publish.
                </span>
              </Link>
              <Link to="/admin/settings">
                <strong>3. Set up delivery</strong>
                <span>
                  Enter delivery fees and the payment methods you accept.
                </span>
              </Link>
              <Link to="/admin/orders">
                <strong>4. Manage orders</strong>
                <span>
                  Open an order to check payment and update delivery status.
                </span>
              </Link>
            </div>
          </details>
          <div className="metrics">
            {metrics.map(([label, col, val], i) => (
              <Link
                key={label}
                className="panel"
                to={
                  col === "status"
                    ? "/admin/inquiries"
                    : "/admin/orders?" + col + "=" + val
                }
              >
                <span>
                  <Icon
                    name={
                      ["bag", "search", "layers", "truck", "check", "chat"][i]
                    }
                  />
                  {label}
                </span>
                <strong>{data.counts[i]}</strong>
                <Icon name="diagonal" />
              </Link>
            ))}
          </div>
          <div className="deskHeading">
            <h2>Latest new orders</h2>
            <Link to="/admin/orders">
              All orders <Icon name="arrow" />
            </Link>
          </div>
          <OrderRows list={data.list} />
        </>
      )}
    </>
  );
}
export function Orders() {
  const [params, set] = useSearchParams();
  const [search, S] = useState("");
  const [applied, apply] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => apply(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const page = Math.max(1, Number(params.get("page")) || 1);
  function update(k, v) {
    const q = new URLSearchParams(params);
    q.delete("page");
    if (v) q.set(k, v);
    else q.delete(k);
    set(q, { replace: true });
  }
  const { data, waiting, reload } = useData(
    async () => {
      let q = api
        .from("orders")
        .select(unique)
        .order("created_at", { ascending: false })
        .order("id");
      for (const key of ["order_status", "payment_status", "payment_method"])
        if (params.get(key)) q = q.eq(key, params.get(key));
      const date = params.get("date");
      if (date) {
        const d = new Date(date + "T00:00:00+05:00");
        q = q
          .gte("created_at", d.toISOString())
          .lt("created_at", new Date(d.valueOf() + 86400000).toISOString());
      }
      if (applied) {
        const term = applied.toUpperCase().replace(/[^A-Z0-9-]/g, "");
        if (!term) return [];
        const phone = term.replace(/-/g, "").replace(/^92/, "0");
        q = q.or(
          "order_number.ilike.*" + term + "*,phone.like.*" + phone + "*",
        );
      }
      return read(q.range((page - 1) * 20, page * 20));
    },
    JSON.stringify([params.toString(), applied]),
  );
  return (
    <>
      <div className="tools">
        <h1>Orders</h1>
        <button onClick={reload}>Refresh</button>
      </div>
      <div className="panel filterOrders">
        <div className="tools">
          <button
            aria-pressed={
              params.get("payment_status") === "awaiting_verification"
            }
            onClick={() => {
              S("");
              set({ payment_status: "awaiting_verification" });
            }}
          >
            Review payments
          </button>
          {["new", "confirmed", "shipped"].map((status) => (
            <button
              key={status}
              aria-pressed={params.get("order_status") === status}
              onClick={() =>
                update(
                  "order_status",
                  params.get("order_status") === status ? "" : status,
                )
              }
            >
              {nameOf(status)}
            </button>
          ))}
          <button
            onClick={() => {
              S("");
              set({});
            }}
          >
            Clear filters
          </button>
        </div>
        <div className="fields">
          <Input
            title="Phone or order number"
            type="search"
            value={search}
            onChange={(e) => {
              S(e.target.value);
              update("page", "");
            }}
          />
          <Input
            title="Order date"
            type="date"
            value={params.get("date") || ""}
            onChange={(e) => update("date", e.target.value)}
          />
          {Object.entries({
            order_status: statuses,
            payment_status: payments,
            payment_method: Object.keys(methods),
          }).map(([key, opts]) => (
            <Select
              key={key}
              title={nameOf(key)}
              empty="All"
              options={opts}
              value={params.get(key) || ""}
              onChange={(e) => update(key, e.target.value)}
            />
          ))}
        </div>
      </div>
      {!data ? (
        waiting
      ) : (
        <>
          <OrderRows list={data.slice(0, 20)} />
          <div className="tools">
            {page > 1 && (
              <button onClick={() => update("page", page - 1)}>Previous</button>
            )}
            {data.length > 20 && (
              <button onClick={() => update("page", page + 1)}>Next</button>
            )}
          </div>
        </>
      )}
    </>
  );
}
function Proof({ path }) {
  const { data, waiting, reload } = useData(
    () =>
      read(api.storage.from("payment-screenshots").createSignedUrl(path, 180)),
    path,
  );
  return (
    <>
      {!data ? (
        waiting
      ) : (
        <a href={data.signedUrl} target="_blank" rel="noreferrer">
          <img
            className="proof"
            src={data.signedUrl}
            alt="Payment screenshot"
          />
        </a>
      )}
      <button type="button" onClick={reload}>
        Refresh screenshot
      </button>
    </>
  );
}
function Parcel({ order: o }) {
  const { run, message } = useAction();
  const text = [
    "AA Garments · " + o.order_number,
    o.customer_name,
    o.phone,
    o.address,
    o.city,
    "Cash to collect: " + money(o.payment_method === "cod" ? o.total : 0),
    o.tracking_number,
  ]
    .filter(Boolean)
    .join("\n");
  if (
    !["cod", "verified"].includes(o.payment_status) ||
    o.order_status === "cancelled"
  )
    return <p role="alert">Check payment and order status before printing.</p>;
  return (
    <>
      <section className="panel parcel">{text}</section>
      <div className="tools noPrint">
        <button className="primary" onClick={() => window.print()}>
          Print
        </button>
        <button
          onClick={() =>
            run(async () => {
              if (navigator.share) {
                await navigator.share({ text });
                return;
              }
              await navigator.clipboard.writeText(text);
              return "Parcel details copied.";
            })
          }
        >
          {navigator.share ? "Share" : "Copy details"}
        </button>
        {message}
      </div>
    </>
  );
}
function Editor({ order: o, reload, saved }) {
  const { reload: refreshStock } = useInventory();
  const { run, busy, message } = useAction();
  const [note, N] = useState(o.admin_note || ""),
    [status, S] = useState(o.order_status),
    [reject, R] = useState(false),
    [reason, W] = useState("");
  const online = o.payment_method !== "cod";
  const paid = ["cod", "verified"].includes(o.payment_status);
  function update(payment) {
    run(async () => {
      const patch = { admin_note: note.trim() || null };
      if (payment) {
        if (payment === "rejected") {
          if (!reason.trim()) throw Error("Enter a rejection reason.");
          patch.admin_note = [note.trim(), "Payment rejected: " + reason.trim()]
            .filter(Boolean)
            .join("\n");
        } else if (
          !window.confirm(
            "Have you confirmed the full amount in your own payment account?",
          )
        )
          return;
        patch.payment_status = payment;
      } else patch.order_status = status;
      await read(
        api
          .from("orders")
          .update(patch)
          .eq("id", o.id)
          .eq("updated_at", o.updated_at)
          .select("id")
          .single(),
      );
      reload();
      if (
        !payment &&
        (status === "cancelled" || o.order_status === "cancelled")
      )
        refreshStock();
      saved(payment ? "Payment " + payment + "." : "Order saved.");
    });
  }
  return (
    <>
      <div className="tools">
        <h1>{o.order_number}</h1>
        {paid && o.order_status !== "cancelled" && (
          <Link to="print">Print / Share</Link>
        )}
      </div>
      <small>
        {stamp(o.created_at)} · {nameOf(o.order_status)}
      </small>
      <div className="fields">
        <div>
          <section className="panel">
            <h2>{o.customer_name}</h2>
            <p>
              {o.address}, {o.city}
            </p>
            <Reach phone={o.phone} />
            {o.notes && <p>Customer note: {o.notes}</p>}
          </section>
          <section className="panel">
            <h2>Items</h2>
            {o.order_items.map((i) => (
              <div key={i.id} className="bill">
                <span>
                  {i.product_name} · {i.size}
                  <small>
                    {i.qty} × {money(i.unit_price)}
                  </small>
                </span>
                {money(i.qty * i.unit_price)}
              </div>
            ))}
            <div className="bill">
              Subtotal <span>{money(o.subtotal)}</span>
            </div>
            <div className="bill">
              Delivery <span>{money(o.delivery_fee)}</span>
            </div>
            <strong className="bill">
              Total <span>{money(o.total)}</span>
            </strong>
          </section>
          <section className="panel">
            <h2>Delivery</h2>
            <p>{o.courier_name || "Courier not booked"}</p>
            <p>Tracking: {o.tracking_number || "Not assigned"}</p>
            <p>{o.courier_status || "No courier update"}</p>
            {o.courier_last_update && (
              <small>{stamp(o.courier_last_update)}</small>
            )}
            {o.courier_error && <p role="alert">{o.courier_error}</p>}
            <div className="tools">
              {/^https:\/\//i.test(o.slip_url) && (
                <a target="_blank" rel="noreferrer" href={o.slip_url} download>
                  Download slip
                </a>
              )}
              <button onClick={reload}>Refresh saved status</button>
              <button disabled>Ship order</button>
            </div>
            <small>
              Automatic booking and tracking need the courier connection.
            </small>
          </section>
        </div>
        <fieldset disabled={busy}>
          <section className="panel">
            <h2>{methods[o.payment_method]}</h2>
            <strong>{nameOf(o.payment_status)}</strong>
            {online && (
              <>
                <p>Transaction ID: {o.transaction_id}</p>
                <Proof path={o.screenshot_path} />
                {o.payment_status !== "verified" &&
                  o.order_status !== "cancelled" && (
                    <>
                      <p>
                        Check your account for {money(o.total)} before approval.
                      </p>
                      <div className="tools">
                        <button
                          className="primary"
                          onClick={() => update("verified")}
                        >
                          Approve
                        </button>
                        {o.payment_status !== "rejected" && (
                          <button onClick={() => R(!reject)}>Reject</button>
                        )}
                      </div>
                      {reject && (
                        <>
                          <Input
                            title="Rejection reason"
                            value={reason}
                            onChange={(e) => W(e.target.value)}
                          />
                          <button
                            disabled={!reason.trim()}
                            onClick={() => update("rejected")}
                          >
                            Confirm rejection
                          </button>
                        </>
                      )}
                    </>
                  )}
              </>
            )}
          </section>
          <section className="panel">
            <Select
              title="Order status"
              options={statuses.filter(
                (s) => paid || !["shipped", "delivered"].includes(s),
              )}
              value={status}
              onChange={(e) => S(e.target.value)}
            />
            {status !== o.order_status &&
              o.order_items.some((i) => i.stock_session) && (
                <small role="status">
                  {status === "cancelled"
                    ? "Saving will return units to options that are still tracked."
                    : o.order_status === "cancelled"
                      ? "Reopening will check and deduct stock again."
                      : status === "returned"
                        ? "Check returned items before adding them back to stock in Products."
                        : null}
                </small>
              )}
            <Input
              title="Admin note"
              type="area"
              value={note}
              onChange={(e) => N(e.target.value)}
            />
            <button className="primary" onClick={() => update()}>
              Save order
            </button>
            {message}
          </section>
        </fieldset>
      </div>
    </>
  );
}
export function Order({ print = false }) {
  const { id } = useParams();
  const [notice, saved] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => saved(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  const { data, waiting, reload } = useData(
    () =>
      read(api.from("orders").select("*,order_items(*)").eq("id", id).single()),
    id,
  );
  return (
    <>
      <Link
        className="back noPrint"
        to={print ? "/admin/orders/" + id : "/admin/orders"}
      >
        ← {print ? "Order details" : "Orders"}
      </Link>
      {!data ? (
        waiting
      ) : print ? (
        <Parcel order={data} />
      ) : (
        <>
          <Editor
            key={data.updated_at}
            order={data}
            reload={reload}
            saved={saved}
          />
          {notice && (
            <p role="status" className="savedNotice">
              {notice}
            </p>
          )}
        </>
      )}
    </>
  );
}
