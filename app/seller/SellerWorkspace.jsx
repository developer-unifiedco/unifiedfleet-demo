"use client";

import { useEffect, useRef, useState } from "react";
import {
  ClipboardCheck,
  LayoutDashboard,
  Map,
  MapPin,
  PackageOpen,
  Plus,
  PackageCheck,
  ReceiptText,
  Settings2,
  UserRound,
} from "lucide-react";
import {
  Dropdown,
  Form,
  Modal,
  PageHead,
  optionRows,
} from "../components/AdminUI";
import {
  ActivityButton,
  CommandShell,
  useCommandTheme,
} from "../components/CommandShell";
import RouteAtlas from "../components/RouteAtlas";
import {
  AppearanceSettings,
  MapSettings,
  OrbitSwitch,
  Shortcuts,
} from "../components/DashboardPreferences";
import { LoadForm } from "../modules/Inventory";
import {
  InvoiceDetail,
  InvoiceForm,
  ReceiptForm,
  ReturnForm,
} from "../modules/Sales";
import {
  activeLoads,
  byId,
  customerName,
  dateLabel,
  isSettled,
} from "../workspace";
import { useWorkspace } from "../useWorkspace";
import { availableRoutes, readDraft, writeDraft } from "./fieldDay";
import {
  AddStop,
  CloseView,
  HandoverForm,
  SellerEmpty,
  SellView,
  StockView,
  StopView,
  VisitDetail,
} from "./SellerViews";
import SellerToday from "./SellerToday";
import "./seller.css";

const tabs = [
  {
    id: "today",
    label: "Today",
    title: "Today on route",
    icon: LayoutDashboard,
  },
  { id: "map", label: "Route map", icon: Map },
  { id: "stops", label: "Stops", icon: MapPin },
  { id: "sell", label: "Sell", icon: ReceiptText },
  { id: "stock", label: "Stock", icon: PackageCheck },
  { id: "close", label: "Close day", icon: ClipboardCheck },
];
const settings = { id: "settings", label: "Settings", icon: Settings2 };

function FieldDay({
  db,
  route,
  tab,
  go,
  commit,
  announce,
  active,
  setActive,
  appearance,
}) {
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(() => readDraft(route.id));
  const close = () => setActive(null);
  function checkout(customerId) {
    setActive({ type: "invoice", customerId });
  }
  function payment(invoiceId, customerId) {
    setActive({ type: "payment", invoiceId, customerId });
  }
  function openVisit(id) {
    setActive({ type: "visit", id });
  }
  function add() {
    setActive({ type: "add-stop" });
  }
  function resume() {
    setActive({ type: "invoice", resume: true });
  }
  function receive(id) {
    setActive({ type: "load", id });
  }
  function damage() {
    setActive({ type: "damage" });
  }
  function openHandover() {
    setActive({ type: "handover" });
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
      if (tab !== "today") go("sell");
      announce("Draft saved on this device.");
    }
  }
  function run(operation, message) {
    try {
      return commit(operation(), message);
    } catch (error) {
      announce(error.message);
      return false;
    }
  }
  const visit = byId(route.visits, active?.id);
  const load = byId(db.loads, active?.id);
  const invoice = byId(db.invoices, active?.id);
  const finalized =
    isSettled(db, route.id) ||
    db.settlements.some(
      (row) => row.routeId === route.id && row.sellerSubmission,
    );
  const working = route.status === "On route" && !finalized;
  const canHandover =
    !finalized &&
    route.status !== "Planned" &&
    activeLoads(db, route.van).length === 0;
  return (
    <>
      <div className="command-page seller-view" key={tab}>
        {tab === "today" && (
          <SellerToday
            db={db}
            route={route}
            draft={draft}
            checkout={checkout}
            openVisit={openVisit}
            add={add}
            resume={resume}
            payment={payment}
            receive={receive}
            damage={damage}
            creditReturn={creditReturn}
            openHandover={openHandover}
            run={run}
          />
        )}
        {tab === "map" && (
          <RouteAtlas
            settings={appearance.preferences}
            onSettingChange={appearance.setPreference}
            expanded
            activeRoutes={[route]}
            selected={selected}
            onSelect={setSelected}
          />
        )}
        {tab === "stops" && (
          <StopView
            db={db}
            route={route}
            openVisit={openVisit}
            add={add}
            commit={commit}
          />
        )}
        {tab === "sell" && (
          <SellView
            db={db}
            route={route}
            draft={draft}
            checkout={checkout}
            resume={resume}
            discard={() => setActive({ type: "discard" })}
            payment={payment}
            creditReturn={creditReturn}
            openInvoice={(id) => setActive({ type: "invoice-detail", id })}
          />
        )}
        {tab === "stock" && (
          <StockView db={db} route={route} receive={receive} damage={damage} />
        )}
        {tab === "close" && (
          <CloseView db={db} route={route} openHandover={openHandover} />
        )}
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
      {active?.type === "handover" && canHandover && (
        <HandoverForm db={db} route={route} commit={commit} close={close} />
      )}
      {active?.type === "load" &&
        !finalized &&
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
            if (tab !== "today") go("sell");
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
          customerId={active.customerId}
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
  const [sellerId, setSellerId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [tab, setTab] = useState("today");
  const [active, setActive] = useState(null);
  const [notice, setNotice] = useState("");
  const appearance = useCommandTheme();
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
  const waiting = route ? activeLoads(db, route.van) : [];
  const canInvoice =
    route?.status === "On route" &&
    route.visits.some(
      (visit) =>
        visit.outcome !== "Missed" &&
        byId(db.customers, visit.customerId)?.status === "Active",
    );
  const date = route?.date ?? db.settings.date;

  function chooseSeller(id) {
    setSellerId(id);
    setRouteId("");
    setActive(null);
    try {
      sessionStorage.setItem("uf-field-seller", id);
      sessionStorage.removeItem("uf-field-route");
    } catch {}
    go("today");
  }
  function chooseRoute(id) {
    setRouteId(id);
    setActive(null);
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
    if (next !== tab) location.hash = next;
  }

  useEffect(() => {
    function readTab() {
      const key = location.hash.slice(1);
      setTab([...tabs, settings].some(({ id }) => id === key) ? key : "today");
    }
    const init = setTimeout(() => {
      try {
        setSellerId(sessionStorage.getItem("uf-field-seller") ?? "");
        setRouteId(sessionStorage.getItem("uf-field-route") ?? "");
      } catch {}
      readTab();
    }, 0);
    window.addEventListener("hashchange", readTab);
    return () => {
      clearTimeout(init);
      clearTimeout(timer.current);
      window.removeEventListener("hashchange", readTab);
    };
  }, []);
  useEffect(() => {
    document.title =
      ([...tabs, settings].find(({ id }) => id === tab)?.label ?? "Today") +
      " | UnifiedFleet Van Seller";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);

  const alerts = waiting.map((row) => ({
    id: row.id,
    icon: PackageOpen,
    title: "Load awaiting receipt",
    detail: `Van ${row.van} · ${row.id}`,
    href: "#stock",
  }));
  const search = [
    {
      name: "Actions",
      items: canInvoice
        ? [
            {
              id: "new-invoice",
              icon: Plus,
              label: "New invoice",
              run: () => setActive({ type: "invoice" }),
            },
          ]
        : [],
    },
    {
      name: "Customer stops",
      searchOnly: true,
      items:
        route?.visits.map((visit) => ({
          id: visit.id,
          icon: MapPin,
          label: customerName(db, visit.customerId),
          hint: visit.outcome,
          run: () => setActive({ type: "visit", id: visit.id }),
        })) ?? [],
    },
    {
      name: "Invoices",
      searchOnly: true,
      items: route
        ? db.invoices
            .filter((row) => row.routeId === route.id)
            .map((row) => ({
              id: row.id,
              icon: ReceiptText,
              label: row.id + " · " + customerName(db, row.customerId),
              run: () => setActive({ type: "invoice-detail", id: row.id }),
            }))
        : [],
    },
  ].filter(({ items }) => items.length);

  return (
    <CommandShell
      name="Seller"
      subtitle="Van seller command center"
      depot={route?.name ?? db.settings.depot}
      date={dateLabel(date)}
      active={tab}
      items={tabs.map((item) => ({
        ...item,
        count:
          item.id === "stops"
            ? route?.visits.filter((visit) =>
                ["Planned", "Checked in"].includes(visit.outcome),
              ).length
            : item.id === "stock"
              ? waiting.length
              : undefined,
      }))}
      settings={settings}
      profile={seller ?? { name: "Van Seller", role: "Field workspace" }}
      {...appearance}
      search={search}
      alternateHref="/"
      alternateLabel="Open Fleet Admin"
      notice={notice}
      controls={{
        searchLabel: "Search stops, invoices…",
        leading: (
          <>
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
                className="command-route-picker"
                value={route?.id}
                options={optionRows(routes, (row) => row.name)}
                onChange={chooseRoute}
              />
            )}
          </>
        ),
        trailing: (
          <>
            {tab === "map" && <OrbitSwitch appearance={appearance} />}
            <ActivityButton items={alerts} />
            <button
              type="button"
              className="command-control command-primary command-new"
              aria-label="New invoice"
              disabled={!canInvoice}
              onClick={() => setActive({ type: "invoice" })}
            >
              <Plus size={16} aria-hidden="true" />
              <span>New invoice</span>
            </button>
          </>
        ),
      }}
    >
      <div className="seller-workspace">
        {tab === "settings" ? (
          <div className="command-page" key="settings">
            <PageHead
              title="Settings"
              description="Set the appearance and map behavior on this device."
            />
            <div className="command-settings-grid">
              <AppearanceSettings appearance={appearance} />
              <MapSettings appearance={appearance} />
              <Shortcuts />
            </div>
          </div>
        ) : route ? (
          <FieldDay
            key={route.id}
            db={db}
            route={route}
            tab={tab}
            go={go}
            commit={commit}
            announce={announce}
            active={active}
            setActive={setActive}
            appearance={appearance}
          />
        ) : (
          <div className="command-page">
            <h1>Today’s route</h1>
            <SellerEmpty />
          </div>
        )}
      </div>
    </CommandShell>
  );
}
