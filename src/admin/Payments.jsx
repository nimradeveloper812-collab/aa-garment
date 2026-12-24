import { useEffect, useState, useId } from "react";
import { Link } from "react-router-dom";
import { api, read, stamp, Input, useAction, useData } from "./common";
import { money } from "../lib/catalog";
import { methods, paymentLabels } from "../lib/orders";

export function useOrderUpdates(reload) {
  const key = useId();
  useEffect(() => {
    const channel = api
      .channel("aa-payments-" + key)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        reload,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") reload();
      });
    const timer = setInterval(reload, 60000);
    return () => {
      clearInterval(timer);
      api.removeChannel(channel);
    };
  }, [key, reload]);
}
export function PaymentMetrics() {
  const { data, reload, waiting } = useData(() =>
    read(api.rpc("payment_summary")),
  );
  useOrderUpdates(reload);
  if (!data) return waiting;
  return (
    <div className="paymentMetrics">
      {[
        [
          "Orders today",
          data.today,
          "/admin/orders?date=" +
            new Intl.DateTimeFormat("sv-SE", {
              timeZone: "Asia/Karachi",
            }).format(new Date()),
        ],
        [
          "Pending verification",
          data.pending,
          "/admin/payments?status=under_verification",
        ],
        ["Verified payments", money(data.paid), "/admin/payments?status=paid"],
        [
          "COD to collect",
          money(data.cod),
          "/admin/payments?status=cod_pending",
        ],
      ].map(([title, value, to]) => (
        <Link to={to} key={title}>
          <span>{title}</span>
          <strong>{value}</strong>
        </Link>
      ))}
    </div>
  );
}
function Proof({ path }) {
  const [src, setSrc] = useState("");
  const { data, waiting, reload } = useData(
    () => read(api.storage.from("payment-screenshots").download(path)),
    path,
  );
  useEffect(() => {
    if (!data) return;
    const href = URL.createObjectURL(data);
    setSrc(href);
    return () => URL.revokeObjectURL(href);
  }, [data]);
  return (
    <>
      {src ? (
        <a href={src} target="_blank" rel="noreferrer">
          <img className="proof" src={src} alt="Payment screenshot" />
        </a>
      ) : (
        waiting
      )}
      <button type="button" onClick={reload}>
        Refresh screenshot
      </button>
    </>
  );
}

function historyValue(name, value) {
  if (name === "payment_status" && Object.hasOwn(paymentLabels, value))
    return paymentLabels[value];
  return value == null || value === "" ? "—" : String(value);
}
function Audit({ id, version }) {
  const { data, waiting } = useData(
    () =>
      read(
        api
          .from("admin_history")
          .select("id,action,admin_id,changes,created_at")
          .eq("order_id", id)
          .order("created_at", { ascending: false }),
      ),
    id + version,
  );
  return (
    <details className="audit">
      <summary>Activity history</summary>
      {!data ? (
        waiting
      ) : !data.length ? (
        <small>No changes recorded yet.</small>
      ) : (
        data.map((entry) => (
          <div key={entry.id}>
            <strong>{entry.action}</strong>
            <small>
              {stamp(entry.created_at)} ·{" "}
              {entry.admin_id ? "Admin " + entry.admin_id : "Customer"}
            </small>
            {Object.entries(entry.changes).map(([name, change]) => (
              <p key={name}>
                {name.replaceAll("_", " ")} ·{" "}
                {historyValue(name, change.from)} →{" "}
                {historyValue(name, change.to)}
              </p>
            ))}
          </div>
        ))
      )}
    </details>
  );
}
export function PaymentReview({ order: o, reload, saved }) {
  const [reject, setReject] = useState(false),
    [reason, setReason] = useState("");
  const { run, message, busy } = useAction();
  const closed = ["cancelled", "returned"].includes(o.order_status);
  function review(decision) {
    const prompt = {
      approve:
        "Have you checked the actual deposit in your account and received " +
        money(o.total) +
        "?",
      reject: "Reject this payment and show the customer your reason?",
      collect:
        "Confirm you received " +
        money(o.total) +
        " in cash for " +
        o.order_number +
        "?",
      refund:
        "Have you already returned " +
        money(o.total) +
        " to the customer? This only records a completed refund.",
    };
    if (!window.confirm(prompt[decision])) return;
    run(async () => {
      await read(
        api.rpc("review_payment", {
          order_id: o.id,
          expected_update: o.updated_at,
          decision,
          reason: decision === "reject" ? reason.trim() : null,
        }),
      );
      saved("Payment updated.");
      reload();
    });
  }
  return (
    <section className="panel reviewPanel">
      <h2>
        {methods[o.payment_method]} · {money(o.total)}
      </h2>
      <span className={"paymentBadge " + o.payment_status}>
        {paymentLabels[o.payment_status]}
      </span>
      {o.transaction_id && (
        <div className="paymentInfo">
          <small>Transaction ID</small>
          <strong>{o.transaction_id}</strong>
          {o.sender_name && (
            <>
              <small>Sender</small>
              <strong>
                {o.sender_name} · {o.sender_number}
              </strong>
            </>
          )}
          {o.payment_account && (
            <>
              <small>Receiving account</small>
              {o.payment_account.institution} · {o.payment_account.title} ·{" "}
              {o.payment_account.number}
            </>
          )}
          {o.screenshot_path ? (
            <Proof path={o.screenshot_path} />
          ) : (
            <small>No screenshot attached</small>
          )}
        </div>
      )}
      {o.rejection_reason && (
        <p>Reason shared with customer · {o.rejection_reason}</p>
      )}
      <fieldset disabled={busy}>
        {o.payment_status === "under_verification" && !closed && (
          <>
            <p>Check the deposit in your account before approving.</p>
            {!reject ? (
              <div className="tools">
                <button className="primary" onClick={() => review("approve")}>
                  Approve
                </button>
                <button onClick={() => setReject(true)}>Reject</button>
              </div>
            ) : (
              <>
                <Input
                  type="area"
                  title="Rejection reason"
                  value={reason}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                />
                <small>The customer will see this reason on Track Order.</small>
                <div className="tools">
                  <button
                    disabled={!reason.trim()}
                    className="danger"
                    onClick={() => review("reject")}
                  >
                    Confirm rejection
                  </button>
                  <button onClick={() => setReject(false)}>Cancel</button>
                </div>
              </>
            )}
          </>
        )}
        {o.payment_status === "cod_pending" && !closed && (
          <button className="primary" onClick={() => review("collect")}>
            Confirm cash received
          </button>
        )}
        {o.payment_status === "paid" && (
          <button onClick={() => review("refund")}>Record refund</button>
        )}
      </fieldset>
      {busy && <p role="status">Saving payment…</p>}
      {message}
      <Audit id={o.id} version={o.updated_at} />
    </section>
  );
}
const cols = [
  "Order",
  "Date (PKT)",
  "Customer",
  "Phone",
  "Method",
  "Amount (PKR)",
  "Transaction ID",
  "Screenshot",
  "Status",
];
function paymentRows(filters, start, size) {
  let q = api
    .from("orders")
    .select(
      "id,order_number,created_at,customer_name,phone,payment_method,total,transaction_id,screenshot_path,payment_status,order_status",
    )
    .order("created_at", { ascending: false })
    .order("id");
  if (filters.method) q = q.eq("payment_method", filters.method);
  if (filters.status) q = q.eq("payment_status", filters.status);
  if (filters.date) {
    const d = new Date(filters.date + "T00:00:00+05:00");
    q = q
      .gte("created_at", d.toISOString())
      .lt("created_at", new Date(d.valueOf() + 86400000).toISOString());
  }
  if (filters.term.trim()) {
    const term = filters.term.trim().replace(/[^a-zA-Z0-9._/-]/g, "");
    if (!term) return Promise.resolve([]);
    const phone = term.replace(/-/g, "").replace(/^92/, "0");
    const conditions = [
      "order_number.ilike.*" + term + "*",
      "transaction_id.ilike.*" + term + "*",
    ];
    if (/^\d+$/.test(phone)) conditions.push("phone.like.*" + phone + "*");
    q = q.or(conditions.join(","));
  }
  return read(q.range(start, start + size - 1));
}
function saveCSV(rows) {
  function cell(value) {
    const s = String(value ?? "");
    return (
      '"' +
      (/^\s*[=+@-]|^[\r\n\t]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  }
  const records = rows.map((o) => [
    o.order_number,
    stamp(o.created_at),
    o.customer_name,
    o.phone,
    methods[o.payment_method],
    o.total,
    o.transaction_id,
    o.screenshot_path ? "Attached" : "—",
    paymentLabels[o.payment_status],
  ]);
  const csv = [cols, ...records]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "AA-Garments-payments.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function Payments() {
  const [filters, change] = useState(() => {
    const status = new URLSearchParams(location.search).get("status");
    return {
      term: "",
      method: "",
      status: Object.hasOwn(paymentLabels, status) ? status : "",
      date: "",
    };
  });
  const [search, type] = useState("");
  const [page, go] = useState(0);
  const update = (k, v) => {
    go(0);
    change((old) => ({ ...old, [k]: v }));
  };
  useEffect(() => {
    const timer = setTimeout(() => update("term", search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const { data, reload, waiting } = useData(
    () => paymentRows(filters, page * 20, 21),
    JSON.stringify([filters, page]),
  );
  const { run, busy, message } = useAction();
  useOrderUpdates(reload);
  function exportAll() {
    run(async () => {
      let all = [];
      while (true) {
        const next = await paymentRows(filters, all.length, 500);
        all.push(...next);
        if (next.length < 500) break;
      }
      if (!all.length) throw Error("No payments to export.");
      saveCSV(all);
    });
  }
  return (
    <>
      <div className="tools">
        <h1>Payments</h1>
        <button
          className="primary"
          disabled={!data?.length || busy || search !== filters.term}
          onClick={exportAll}
        >
          {busy ? "Preparing…" : "Export CSV"}
        </button>
      </div>
      <small>
        Pakistan time · Amounts in PKR · Select an order to review payment.
      </small>
      {message}
      <section className="panel payTable">
        <div className="payFilters">
          <Input
            title="Search payments"
            type="search"
            placeholder="Order, phone or transaction ID"
            value={search}
            maxLength={100}
            onChange={(e) => type(e.target.value)}
          />
          {[
            ["method", "Method", methods],
            ["status", "Payment status", paymentLabels],
          ].map(([key, label, opts]) => (
            <label key={key}>
              {label}
              <select
                value={filters[key]}
                onChange={(e) => update(key, e.target.value)}
              >
                <option value="">All</option>
                {Object.entries(opts).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Input
            title="Date"
            type="date"
            value={filters.date}
            onChange={(e) => update("date", e.target.value)}
          />
        </div>
        {!data ? (
          waiting
        ) : !data.length ? (
          <p>No payments match these filters.</p>
        ) : (
          <div className="payScroll">
            <table>
              <thead>
                <tr>
                  {cols.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 20).map((o) => {
                  const to = "/admin/orders/" + o.id;
                  const cells = [
                    <Link to={to}>{o.order_number}</Link>,
                    stamp(o.created_at),
                    o.customer_name,
                    o.phone,
                    methods[o.payment_method],
                    money(o.total),
                    o.transaction_id || "—",
                    o.screenshot_path ? <Link to={to}>View proof</Link> : "—",
                    <span className={"paymentBadge " + o.payment_status}>
                      {paymentLabels[o.payment_status]}
                    </span>,
                  ];
                  return (
                    <tr key={o.id}>
                      {cells.map((value, i) => (
                        <td key={cols[i]} data-label={cols[i]}>
                          {value}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="stockPager">
          <span>Page {page + 1}</span>
          <button disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </button>
          <button
            disabled={!data || data.length <= 20}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </>
  );
}
