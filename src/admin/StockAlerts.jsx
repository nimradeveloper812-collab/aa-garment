import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { Icon } from "../Store";
import { localPreview, previewKey } from "../lib/catalog";
import { lowOptions } from "../lib/stock";
import { api, useData } from "./common";
import { products } from "./inventory";

const Inventory = createContext(null);
export const useInventory = () => useContext(Inventory);
const deviceKey = "aa-stock-desktop-v1";
const batchSize = 25;
const desktopSupported =
  !localPreview && window.isSecureContext && "Notification" in window;

function alertRows(catalogue) {
  return catalogue
    .flatMap((p) =>
      lowOptions(p).map(([option, qty]) => ({
        key: JSON.stringify([p.id, option]),
        id: p.id,
        name: p.name,
        option,
        qty,
      })),
    )
    .sort(
      (a, b) =>
        a.qty - b.qty ||
        a.name.localeCompare(b.name) ||
        a.option.localeCompare(b.option),
    );
}
function describe(row) {
  return row.name + " · " + row.option + " · " + row.qty + " left";
}
function desktopEnabled() {
  try {
    return (
      desktopSupported &&
      Notification.permission === "granted" &&
      localStorage.getItem(deviceKey) === "yes"
    );
  } catch {
    return false;
  }
}

// Only mounted after the admin access check, or in the isolated practice catalogue.
export function StockProvider({ children }) {
  const inventory = useData(products);
  const { data, reload } = inventory;
  const alerts = useMemo(() => (data ? alertRows(data) : []), [data]);
  const previous = useRef(null);
  const dialog = useRef(null);
  const desktop = useRef(null);
  const [notice, show] = useState(null);
  const [limit, setLimit] = useState(batchSize);
  const [device, setDevice] = useState(desktopEnabled);
  const [warning, warn] = useState("");
  const open = useCallback(() => {
    show(null);
    setLimit(batchSize);
    dialog.current?.querySelector(".alertList")?.scrollTo(0, 0);
    if (!dialog.current?.open) dialog.current?.showModal();
    reload();
  }, [reload]);

  useEffect(() => {
    window.addEventListener("focus", reload);
    const storage = (e) => {
      if (localPreview && e.key === previewKey) reload();
      if (e.key === deviceKey) setDevice(desktopEnabled());
    };
    window.addEventListener("storage", storage);
    // Reuse the private order feed. A periodic refresh also covers missed events
    // and stock adjustments made by another admin.
    let pending, timer, channel;
    if (!localPreview) {
      const sync = () => {
        if (!pending)
          pending = setTimeout(() => {
            pending = null;
            reload();
          }, 800);
      };
      channel = api
        .channel("owner-stock")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders" },
          sync,
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") sync();
        });
      timer = setInterval(reload, 60000);
    }
    return () => {
      window.removeEventListener("focus", reload);
      window.removeEventListener("storage", storage);
      clearInterval(timer);
      clearTimeout(pending);
      if (channel) api.removeChannel(channel);
      desktop.current?.close();
    };
  }, [reload]);

  useEffect(() => {
    if (!data) return;
    const before = previous.current;
    previous.current = new Set(alerts.map((row) => row.key));
    if (!before) return;
    // An option must leave the low range before it can notify again.
    const added = alerts.filter((row) => !before.has(row.key));
    if (!added.length) {
      show((key) => (previous.current.has(key) ? key : null));
      return;
    }
    if (!dialog.current?.open) show(added[0].key);
    if (!device || !desktopEnabled() || !document.hidden) return;
    try {
      const popup = new Notification(
        added.length === 1
          ? "AA Garments · Low stock"
          : "AA Garments · " + added.length + " new stock alerts",
        {
          body: describe(added[0]),
          tag: "aa-owner-stock",
        },
      );
      desktop.current = popup;
      popup.onclick = () => {
        window.focus();
        popup.close();
        open();
      };
    } catch {
      setDevice(false);
      try {
        localStorage.removeItem(deviceKey);
      } catch {}
      warn("This browser supports in-panel alerts only.");
    }
  }, [alerts, open, data, device]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => show(null), 10000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function toggleDesktop() {
    try {
      if (device) {
        localStorage.removeItem(deviceKey);
        desktop.current?.close();
        setDevice(false);
        return;
      }
      const allowed = await Notification.requestPermission();
      if (allowed !== "granted") {
        warn("Browser alerts are off. You can still check the bell here.");
        return;
      }
      localStorage.setItem(deviceKey, "yes");
      warn("");
      setDevice(true);
    } catch {
      warn("This browser supports in-panel alerts only.");
    }
  }
  const current = alerts.find((row) => row.key === notice);
  const close = () => dialog.current?.close();
  return (
    <Inventory.Provider value={{ ...inventory, alerts, open }}>
      {children}
      {current && (
        <div className="stockToast noPrint" role="status">
          <button onClick={open}>
            <Icon name="bell" />
            <span>
              <strong>Low stock</strong>
              {describe(current)}
            </span>
          </button>
          <button
            onClick={() => show(null)}
            aria-label="Dismiss stock notification"
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      <dialog
        className="stockInbox noPrint"
        ref={dialog}
        aria-labelledby="stockInboxTitle"
      >
        <div className="inboxHeader">
          <h2 id="stockInboxTitle">Stock alerts</h2>
          <button onClick={close} aria-label="Close stock alerts">
            <Icon name="close" />
          </button>
        </div>
        {!data ? (
          inventory.waiting
        ) : alerts.length ? (
          <>
            <small>
              {alerts.length === 1
                ? "1 option is"
                : alerts.length + " options are"}{" "}
              running low. Select one to update its quantity.
            </small>
            <div className="alertList">
              {alerts.slice(0, limit).map((row) => (
                <Link
                  key={row.key}
                  onClick={close}
                  to={"/admin/products/" + row.id}
                  state={{ stockOption: row.option }}
                >
                  <span>
                    <strong>{row.name}</strong>
                    {row.option}
                  </span>
                  <b>{row.qty} left</b>
                  <Icon name="arrow" />
                </Link>
              ))}
              {alerts.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + batchSize)}
                >
                  Show more ({alerts.length - limit} remaining)
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="noAlerts">
            <strong>No low stock alerts right now</strong>
            <small>
              In Products, turn on stock tracking and set the low stock alert
              for each product. Sold-out options are marked separately.
            </small>
          </div>
        )}
        {desktopSupported && (
          <div className="desktopOpt">
            <label className="check">
              <input
                type="checkbox"
                checked={device}
                onChange={toggleDesktop}
              />
              <span>
                Browser notifications
                <small>
                  Show new alerts on this device when the admin tab is open in
                  the background.
                </small>
              </span>
            </label>
            {warning && <small role="status">{warning}</small>}
          </div>
        )}
      </dialog>
    </Inventory.Provider>
  );
}

export function StockBell() {
  const { alerts, open } = useInventory();
  return (
    <button
      type="button"
      className="stockBell"
      onClick={open}
      aria-haspopup="dialog"
      aria-label={"Stock alerts, " + alerts.length + " low"}
    >
      <Icon name="bell" />
      {alerts.length > 0 && <b>{alerts.length > 99 ? "99+" : alerts.length}</b>}
    </button>
  );
}

export function StockSummary() {
  const { alerts, open } = useInventory();
  if (!alerts.length) return null;
  return (
    <button className="alertSummary" onClick={open} aria-haspopup="dialog">
      <Icon name="bell" />
      <span>
        <strong>
          Low stock · {alerts.length}{" "}
          {alerts.length === 1 ? "option" : "options"}
        </strong>
        <small>{describe(alerts[0])}</small>
      </span>
      <b>View alerts</b>
      <Icon name="arrow" />
    </button>
  );
}
