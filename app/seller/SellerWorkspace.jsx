"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ClipboardCheck,
  MapPin,
  Monitor,
  PackageCheck,
  ReceiptText,
  Route,
  UserRound,
} from "lucide-react";
import { Dropdown, Form, Modal, optionRows } from "../components/AdminUI";
import { themes } from "../demo";
import { LoadForm } from "../modules/Inventory";
import {
  InvoiceDetail,
  InvoiceForm,
  ReceiptForm,
  ReturnForm,
} from "../modules/Sales";
import { byId } from "../workspace";
import { useWorkspace } from "../useWorkspace";
import { availableRoutes, readDraft, writeDraft } from "./fieldDay";
import {
  AddStop,
  CloseView,
  SellerEmpty,
  SellView,
  StockView,
  StopView,
  Today,
  VisitDetail,
} from "./SellerViews";
import "./seller.css";

const tabs = [
  ["today", "Today", Route],
  ["stops", "Stops", MapPin],
  ["sell", "Sell", ReceiptText],
  ["stock", "Stock", PackageCheck],
  ["close", "Close day", ClipboardCheck],
];
const themeOptions = Object.entries(themes).map(([value, label]) => ({
  value,
  label,
}));

function SellerBrand() {
  return (
    <span className="brand" translate="no">
      <Image
        width={34}
        height={34}
        src="/icon.svg"
        alt=""
        unoptimized
        loading="eager"
      />
      Unified<span>Fleet</span>
    </span>
  );
}

function SellerNav({ tab, go }) {
  return (
    <nav aria-label="Seller navigation" className="seller-nav">
      {tabs.map(([id, label, Icon]) => (
        <a
          href={"#" + id}
          key={id}
          aria-current={id === tab ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            go(id);
          }}
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

function FieldDay({ db, route, tab, go, commit, announce }) {
  const [active, setActive] = useState(null);
  const [draft, setDraft] = useState(() => readDraft(route.id));
  const close = () => setActive(null);
  function navigate(next) {
    close();
    go(next);
  }
  function checkout(customerId) {
    setActive({ type: "invoice", customerId });
  }
  function payment(invoiceId) {
    setActive({ type: "payment", invoiceId });
  }
  function creditReturn(invoiceId) {
    setActive({ type: "return", invoiceId });
  }
  function saveDraft(updated) {
    if (updated && !writeDraft(route.id, updated)) {
      announce(
        "Browser storage is unavailable. Keep this invoice open or issue it now.",
      );
      return;
    }
    if (!updated && !writeDraft(route.id, null) && draft) {
      announce("Could not remove the saved draft from browser storage.");
      return;
    }
    setDraft(updated);
    if (updated) {
      close();
      go("sell");
      announce("Draft saved on this device.");
    }
  }
  function run(operation, message) {
    try {
      commit(operation(), message);
    } catch (error) {
      announce(error.message);
    }
  }
  const visit = byId(route.visits, active?.id);
  const load = byId(db.loads, active?.id);
  const invoice = byId(db.invoices, active?.id);
  const working = route.status === "On route";
  return (
    <>
      <div className="seller-view" key={tab}>
        {tab === "today" && (
          <Today
            db={db}
            route={route}
            go={navigate}
            checkout={checkout}
            openVisit={(id) => setActive({ type: "visit", id })}
            run={run}
          />
        )}
        {tab === "stops" && (
          <StopView
            db={db}
            route={route}
            openVisit={(id) => setActive({ type: "visit", id })}
            add={() => setActive({ type: "add-stop" })}
          />
        )}
        {tab === "sell" && (
          <SellView
            db={db}
            route={route}
            draft={draft}
            checkout={checkout}
            resume={() => setActive({ type: "invoice", resume: true })}
            discard={() => setActive({ type: "discard" })}
            payment={payment}
            creditReturn={creditReturn}
            openInvoice={(id) => setActive({ type: "invoice-detail", id })}
          />
        )}
        {tab === "stock" && (
          <StockView
            db={db}
            route={route}
            receive={(id) => setActive({ type: "load", id })}
            damage={() => setActive({ type: "damage" })}
          />
        )}
        {tab === "close" && <CloseView db={db} route={route} commit={commit} />}
      </div>
      {active?.type === "visit" && visit && (
        <VisitDetail
          db={db}
          route={route}
          visit={visit}
          commit={commit}
          close={close}
          checkout={checkout}
          payment={payment}
          creditReturn={creditReturn}
        />
      )}
      {active?.type === "add-stop" && working && (
        <AddStop db={db} route={route} commit={commit} close={close} />
      )}
      {active?.type === "load" &&
        load?.van === route.van &&
        load.status === "In transit" && (
          <LoadForm db={db} row={load} commit={commit} close={close} />
        )}
      {active?.type === "invoice" && working && (
        <InvoiceForm
          db={db}
          fieldRoute={route}
          commit={commit}
          close={close}
          customerId={active.customerId}
          draft={active.resume ? draft : null}
          saveDraft={saveDraft}
          onIssued={(id) => {
            if (active.resume) saveDraft(null);
            go("sell");
            setActive({ type: "invoice-detail", id });
          }}
        />
      )}
      {active?.type === "invoice-detail" && invoice && (
        <InvoiceDetail
          db={db}
          row={invoice}
          fieldCopy
          close={close}
          pay={working ? () => payment(invoice.id) : undefined}
        />
      )}
      {active?.type === "payment" && working && (
        <ReceiptForm
          db={db}
          commit={commit}
          close={close}
          fieldRoute={route}
          invoiceId={active.invoiceId}
        />
      )}
      {["return", "damage"].includes(active?.type) && working && (
        <ReturnForm
          db={db}
          commit={commit}
          close={close}
          fieldRoute={route}
          initialType={
            active.type === "damage" ? "Van damage" : "Customer return"
          }
          initialInvoiceId={active.invoiceId}
        />
      )}
      {active?.type === "discard" && (
        <Modal
          title="Discard the saved invoice?"
          description="The invoice draft will be removed from this device."
          close={close}
        >
          <Form
            cancel={close}
            submit={() => {
              saveDraft(null);
              close();
            }}
            verb="Discard draft"
            danger
          >
            <p className="muted">
              Issued invoices and van stock stay in the route ledger.
            </p>
          </Form>
        </Modal>
      )}
    </>
  );
}

export default function SellerWorkspace() {
  const [db, saveWorkspace] = useWorkspace();
  const [ready, setReady] = useState(false);
  const [sellerId, setSellerId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [theme, setTheme] = useState("default");
  const [tab, setTab] = useState("today");
  const [notice, setNotice] = useState("");
  const timer = useRef(null);
  const sellers = db.people.filter(
    (row) =>
      row.status === "Active" && row.role.toLowerCase().includes("seller"),
  );
  const seller = byId(sellers, sellerId) ?? sellers[0];
  const routes = availableRoutes(db, seller?.id);
  const route =
    byId(routes, routeId) ??
    routes.find((row) => row.status === "On route") ??
    routes[0];
  function applyTheme(next) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("unifiedfleet-theme", next);
    } catch {}
  }
  function chooseSeller(id) {
    setSellerId(id);
    setRouteId("");
    try {
      sessionStorage.setItem("uf-field-seller", id);
      sessionStorage.removeItem("uf-field-route");
    } catch {}
    go("today");
  }
  function chooseRoute(id) {
    setRouteId(id);
    try {
      sessionStorage.setItem("uf-field-route", id);
    } catch {}
    go("today");
  }
  function announce(message) {
    clearTimeout(timer.current);
    setNotice(message);
    timer.current = setTimeout(() => setNotice(""), 3900);
  }
  function commit(next, message) {
    const result = saveWorkspace(next);
    if (!result.saved)
      announce(
        "A workspace change arrived from another tab. Review the latest record and try again.",
      );
    else
      announce(
        result.persistent
          ? message
          : "Updated for this session. Browser storage is unavailable.",
      );
    return result.saved;
  }
  function go(next) {
    if (next !== tab) {
      setTab(next);
      location.hash = next;
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
  useEffect(() => {
    function readTab() {
      const key = location.hash.slice(1);
      setTab(tabs.some(([id]) => id === key) ? key : "today");
    }
    const init = setTimeout(() => {
      try {
        const saved = localStorage.getItem("unifiedfleet-theme");
        if (saved && Object.hasOwn(themes, saved)) applyTheme(saved);
        setSellerId(sessionStorage.getItem("uf-field-seller") ?? "");
        setRouteId(sessionStorage.getItem("uf-field-route") ?? "");
      } catch {}
      readTab();
      setReady(true);
    }, 0);
    window.addEventListener("hashchange", readTab);
    return () => {
      clearTimeout(init);
      clearTimeout(timer.current);
      window.removeEventListener("hashchange", readTab);
    };
  }, []);
  if (!ready)
    return (
      <main className="splash" role="status">
        <SellerBrand />
        <p>Loading seller workspace…</p>
      </main>
    );
  return (
    <div className="seller-shell">
      <a
        className="skip"
        href="#seller-content"
        onClick={(event) => {
          event.preventDefault();
          document.querySelector("#seller-content")?.focus();
        }}
      >
        Skip to seller workspace
      </a>
      <header className="seller-toolbar">
        <div className="seller-toolbar-content">
          <div className="seller-toolbar-brand">
            <SellerBrand />
            <span>Van Seller</span>
          </div>
          <div className="seller-toolbar-controls">
            <Dropdown
              label="Demo seller"
              value={seller?.id}
              options={optionRows(sellers, (row) => row.name)}
              onChange={chooseSeller}
              icon={UserRound}
            />
            {routes.length > 1 && (
              <Dropdown
                label="Assigned route"
                value={route?.id}
                options={optionRows(routes, (row) => row.name)}
                onChange={chooseRoute}
              />
            )}
            <Dropdown
              label="Seller theme"
              className="toolbar-theme"
              value={theme}
              options={themeOptions}
              onChange={applyTheme}
              icon={Monitor}
            />
          </div>
        </div>
      </header>
      <SellerNav tab={tab} go={go} />
      <main className="seller-main" id="seller-content" tabIndex={-1}>
        {route ? (
          <FieldDay
            key={route.id}
            db={db}
            route={route}
            tab={tab}
            go={go}
            commit={commit}
            announce={announce}
          />
        ) : (
          <>
            <h1>Today’s route</h1>
            <SellerEmpty />
          </>
        )}
      </main>
      <div className="admin-toast seller-toast" role="status">
        {notice && <span>{notice}</span>}
      </div>
    </div>
  );
}
