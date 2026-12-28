"use client";

import { useEffect, useRef, useState } from "react";
import {
  Box,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  Map,
  Plus,
  ReceiptText,
  Route,
  Settings2,
  Store,
  Target,
  TriangleAlert,
  Truck,
  UsersRound,
  Warehouse,
} from "lucide-react";
import { groups, money } from "./demo";
import { Action, Dropdown, Status } from "./components/AdminUI";
import {
  ActivityButton,
  CommandShell,
  useCommandTheme,
} from "./components/CommandShell";
import {
  CardHeading,
  DailyBars,
  Dispatch,
  Distribution,
  Gauge,
  Greeting,
  MetricTile,
  MiniBars,
  RevenueCard,
  Ring,
} from "./components/OverviewCards";
import RouteAtlas from "./components/RouteAtlas";
import { OrbitSwitch } from "./components/DashboardPreferences";
import Module from "./modules";
import { InvoiceDetail, InvoiceForm, ReceiptForm } from "./modules/Sales";
import {
  byId,
  cashForRoute,
  customerName,
  dateLabel,
  invoiceStatus,
  report,
  routeName,
  seedWorkspace,
  slug,
  vanUnits,
} from "./workspace";
import { clearSellerDrafts, useWorkspace } from "./useWorkspace";

const home = "fleet-overview";
const mapId = "live-map";
const nav = [
  {
    id: home,
    label: "Fleet overview",
    title: "Command center",
    icon: LayoutDashboard,
  },
  { id: mapId, label: "Live map", icon: Map },
  { id: "routes-visits", label: "Routes & visits", icon: Route },
  { id: "vehicles", label: "Vehicles", icon: Truck },
  { id: "warehouse-stock", label: "Warehouse stock", icon: Warehouse },
  { id: "customers-credit", label: "Customers & credit", icon: UsersRound },
  {
    id: "analytics-reports",
    label: "Analytics & reports",
    icon: ChartNoAxesCombined,
  },
  { id: "settlements", label: "Settlements", icon: ClipboardCheck },
];
const settings = { id: "settings", label: "Settings", icon: Settings2 };
const extra = groups
  .flatMap(({ items }) =>
    items.map(([label, icon]) => ({ id: slug(label), label, icon })),
  )
  .filter(
    ({ id }) => id !== settings.id && !nav.some((item) => item.id === id),
  );
const pages = [...nav, ...extra, settings];
const routeColors = {
  Planned: "#a06ae6",
  "On route": "#c6f24e",
  Complete: "#8d9088",
};
const invoiceColors = {
  Paid: "#80ad22",
  "Part paid": "#a06ae6",
  Open: "#e57a2a",
  Overdue: "#c84a8f",
};

function routeAlerts(db, permits) {
  return [
    ...db.loads
      .filter((row) => row.status === "Variance" && permits("van-loading"))
      .map((row) => ({
        id: row.id,
        title: "Stock handover variance",
        detail: `Van ${row.van} · ${row.id}`,
        href: "#van-loading",
        icon: TriangleAlert,
      })),
    ...db.settlements
      .filter((row) => row.status !== "Closed" && permits("settlements"))
      .map((row) => {
        const difference =
          row.countedCash === undefined
            ? 0
            : row.countedCash - cashForRoute(db, row.routeId);
        return {
          id: row.id,
          title: difference ? "Cash variance" : "Pending settlement",
          detail:
            routeName(db, row.routeId) +
            (difference
              ? " · " +
                money(Math.abs(difference)) +
                (difference < 0 ? " short" : " over")
              : ""),
          href: "#settlements",
          icon: difference ? TriangleAlert : Clock3,
        };
      }),
  ];
}

function navigateToPage(id) {
  window.location.hash = id;
}

function relativeDate(date, days) {
  const adjusted = new Date(date + "T00:00:00Z");
  adjusted.setUTCDate(adjusted.getUTCDate() + days);
  return adjusted.toISOString().slice(0, 10);
}

function dashboardRoutes(db) {
  return db.routes
    .filter((row) => row.date === db.settings.date)
    .map((row) => ({
      ...row,
      seller: byId(db.people, row.sellerId)?.name ?? "Unassigned",
      sales: report(
        db,
        (entry) => entry.routeId === row.id && entry.date === row.date,
      ).sales,
    }));
}

function Overview({
  db,
  routes,
  routeScope,
  selected,
  setSelected,
  permits,
  alerts,
  openRoute,
  openInvoice,
  appearance,
}) {
  const date = db.settings.date;
  const accepts = (row) => !routeScope || row.routeId === routeScope;
  const totals = report(db, (row) => accepts(row) && row.date === date);
  const prior = report(
    db,
    (row) => accepts(row) && row.date === relativeDate(date, -1),
  );
  const invoices = db.invoices
    .filter((row) => accepts(row) && row.date === date)
    .slice()
    .reverse();
  const statuses = Object.entries(routeColors).map(([label, color]) => ({
    label,
    count: routes.filter((route) => route.status === label).length,
    color,
  }));
  const invoiceStatuses = Object.entries(invoiceColors).map(
    ([label, color]) => ({
      label,
      count: invoices.filter((row) => invoiceStatus(db, row) === label).length,
      color,
    }),
  );
  const stops = routes.reduce((count, route) => count + route.stops, 0);
  const completed = routes.reduce((count, route) => count + route.done, 0);
  const progress = stops ? (completed / stops) * 100 : 0;
  const percentCollected = totals.sales
    ? Math.min(100, (totals.collected / totals.sales) * 100)
    : 0;
  const days = Array.from({ length: 7 }, (_, index) => {
    const current = relativeDate(date, index - 6);
    return {
      label: new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        timeZone: "UTC",
      }).format(new Date(current)),
      value: report(db, (row) => accepts(row) && row.date === current).sales,
      previous: report(
        db,
        (row) => accepts(row) && row.date === relativeDate(current, -7),
      ).sales,
    };
  });
  const entries = [
    ...alerts.map((item) => ({
      ...item,
      label: item.title + " · " + item.detail,
      hint: item.id,
      tone: "warn",
    })),
    ...routes.map((route) => ({
      id: route.id,
      icon: route.status === "Complete" ? CheckCircle2 : Truck,
      label: route.name + " · " + route.status,
      hint: "Van " + route.van,
      onClick: permits("routes-visits") ? () => openRoute(route) : undefined,
      tone: route.status === "Complete" ? "lime" : undefined,
    })),
    ...invoices.map((row) => ({
      id: row.id,
      icon: ReceiptText,
      label: `${row.id} issued to ${customerName(db, row.customerId)}`,
      hint: money(row.total),
      onClick: permits("sales-invoices") ? () => openInvoice(row) : undefined,
    })),
  ];

  return (
    <>
      <Greeting
        title="Fleet command center"
        chips={[
          ["on route", statuses[1].count, routeColors["On route"]],
          ["completed", statuses[2].count, routeColors.Complete],
          ["planned", statuses[0].count, routeColors.Planned],
        ]}
      >
        <b>{routes.length}</b> scheduled routes · <b>{completed}</b> stops
        completed · {dateLabel(date)}
      </Greeting>
      <div className="command-overview">
        <div className="command-overview-left">
          <RevenueCard
            value={totals.sales}
            prior={prior.sales}
            series={days.map((day) => day.value)}
            foot={[
              ["Invoices", totals.count],
              [
                "Avg invoice",
                money(totals.count ? totals.sales / totals.count : 0),
              ],
              ["Collected", money(totals.collected)],
            ]}
          />
          <div className="command-tiles">
            <MetricTile
              label="Stops completed"
              value={completed}
              note={`Across ${stops} planned stops`}
              icon={Clock3}
            >
              <MiniBars
                values={routes.flatMap(({ done, stops }) => [
                  stops,
                  done,
                  Math.max(0, stops - done),
                ])}
              />
            </MetricTile>
            <MetricTile
              label="Collected"
              value={Math.round(percentCollected) + "%"}
              note={money(totals.outstanding) + " outstanding"}
              icon={Target}
            >
              <Ring
                value={percentCollected}
                label={Math.round(percentCollected) + "% collected"}
              />
            </MetricTile>
          </div>
        </div>
        <RouteAtlas
          settings={appearance.preferences}
          onSettingChange={appearance.setPreference}
          selected={selected}
          onSelect={setSelected}
          activeRoutes={routes}
          href={permits(mapId) ? "#live-map" : undefined}
          onDetails={permits("routes-visits") ? openRoute : undefined}
        />
        <Dispatch
          subtitle="Route progress and recent activity"
          statuses={statuses}
          entries={entries}
          action={
            permits("routes-visits") && (
              <a
                className="command-control command-small"
                href="#routes-visits"
              >
                Board
              </a>
            )
          }
        />
        <section className="command-card command-hours">
          <CardHeading
            title="Sales by day"
            subtitle="Business week against the previous week"
            action={
              <div className="command-chart-legend">
                <span>Current</span>
                <span>Previous</span>
              </div>
            }
          />
          <DailyBars data={days} />
        </section>
        <section className="command-card command-gauge-card">
          <CardHeading
            title="Stop completion"
            subtitle="Completed customer visits across the selected routes"
          />
          <Gauge value={progress} label="of planned stops" />
          <div className="command-gauge-legend">
            <span>
              Planned <b>{stops}</b>
            </span>
            <span>
              Remaining <b>{Math.max(0, stops - completed)}</b>
            </span>
          </div>
        </section>
        <section className="command-card command-donut-card">
          <CardHeading
            title="Invoice status"
            subtitle="Today’s invoices by payment status"
          />
          <Distribution
            statuses={invoiceStatuses}
            total={invoices.length}
            label="invoices"
          />
        </section>
        <section className="command-card command-summary-card">
          <CardHeading
            title="Field team"
            subtitle="Stops completed by seller"
            action={
              permits("field-team") && (
                <a className="command-control command-small" href="#field-team">
                  Field team
                </a>
              )
            }
          />
          {routes.map((row) => (
            <div className="command-summary-row" key={row.id}>
              <Truck size={15} aria-hidden="true" />
              <span>{row.seller}</span>
              <b>
                {row.done} / {row.stops}
              </b>
            </div>
          ))}
        </section>
        <section className="command-card command-summary-card">
          <CardHeading title="Busiest routes" subtitle="By net sales" />
          {[...routes]
            .sort((left, right) => right.sales - left.sales)
            .map((row) => (
              <div className="command-summary-row" key={row.id}>
                <Route size={15} aria-hidden="true" />
                <span>{row.name}</span>
                <b>{money(row.sales)}</b>
              </div>
            ))}
        </section>
        <section className="command-card command-summary-card">
          <CardHeading
            title="Van stock"
            subtitle="Sellable units on each scheduled van"
            action={
              permits("van-inventory") && (
                <a
                  className="command-control command-small"
                  href="#van-inventory"
                >
                  Stock
                </a>
              )
            }
          />
          {Array.from(new Set(routes.map((row) => row.van))).map((van) => (
            <div className="command-summary-row" key={van}>
              <Box size={15} aria-hidden="true" />
              <span>Van {van}</span>
              <b>{vanUnits(db, van)}</b>
            </div>
          ))}
        </section>
        <section className="command-card command-recent">
          <CardHeading
            title="Latest invoices"
            subtitle="Sales issued on this business date"
            action={
              permits("sales-invoices") && (
                <a
                  className="command-control command-small"
                  href="#sales-invoices"
                >
                  All invoices
                </a>
              )
            }
          />
          <div className="table-scroll">
            <table className="table admin-table">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Route</th>
                  <th scope="col">Status</th>
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 8).map((row) => (
                  <tr key={row.id}>
                    <td>
                      {permits("sales-invoices") ? (
                        <button
                          className="command-text-button"
                          type="button"
                          onClick={() => openInvoice(row)}
                        >
                          {row.id}
                        </button>
                      ) : (
                        row.id
                      )}
                    </td>
                    <td>{customerName(db, row.customerId)}</td>
                    <td>{routeName(db, row.routeId)}</td>
                    <td>
                      <Status>{invoiceStatus(db, row)}</Status>
                    </td>
                    <td>{money(row.total)}</td>
                  </tr>
                ))}
                {!invoices.length && (
                  <tr>
                    <td colSpan={5}>No invoices on this business date.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

export default function Dashboard() {
  const [active, setActive] = useState(home);
  const [db, saveWorkspace] = useWorkspace();
  const [notice, setNotice] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [routeScope, setRouteScope] = useState("");
  const [selected, setSelected] = useState(null);
  const [opened, setOpened] = useState(null);
  const [request, setRequest] = useState(null);
  const dismiss = useRef(null);
  const appearance = useCommandTheme();
  const preview = byId(db.users, previewId);
  const profile =
    preview ??
    db.users.find((row) => row.role === "Super Admin") ??
    db.users[0];
  const permits = (id) =>
    !preview ||
    id === home ||
    (id === mapId
      ? preview.permissions.includes("routes-visits")
      : preview.permissions.includes(id));
  const visiblePage = permits(active) ? active : home;
  const alerts = routeAlerts(db, permits);
  const allRoutes = dashboardRoutes(db);
  const activeScope = allRoutes.some((route) => route.id === routeScope)
    ? routeScope
    : "";
  const routes = activeScope
    ? allRoutes.filter((route) => route.id === activeScope)
    : allRoutes;
  const isOverview = visiblePage === home;
  const isMap = visiblePage === mapId;
  const invoice = byId(db.invoices, opened?.id);

  function announce(message) {
    clearTimeout(dismiss.current);
    setNotice(message);
    dismiss.current = setTimeout(() => setNotice(""), 3600);
  }
  function commit(next, message) {
    const result = saveWorkspace(next);
    if (!result.saved)
      announce(
        "The workspace changed in another tab. Reopen the record and try again.",
      );
    else if (!result.persistent)
      announce(
        "Changes are available for this session. Browser storage is unavailable.",
      );
    else if (message) announce(message);
    return result.saved;
  }
  function switchPreview(id) {
    setPreviewId(id);
    location.hash = id ? home : "users-roles";
  }
  function openRecord(page, id) {
    setRequest({ page, id });
    setRevision((value) => value + 1);
    navigateToPage(page);
  }
  function openRoute(row) {
    openRecord("routes-visits", row.id);
  }
  function openInvoice(row) {
    setOpened({ type: "invoice", id: row.id });
  }

  useEffect(() => {
    function readPage() {
      const id = location.hash.slice(1);
      setActive(pages.some((page) => page.id === id) ? id : home);
      setRequest((current) => (current?.page === id ? current : null));
    }
    const timer = setTimeout(readPage, 0);
    window.addEventListener("hashchange", readPage);
    return () => {
      clearTimeout(timer);
      clearTimeout(dismiss.current);
      window.removeEventListener("hashchange", readPage);
    };
  }, []);
  useEffect(() => {
    document.title =
      (pages.find(({ id }) => id === visiblePage)?.label ?? "Fleet overview") +
      " | UnifiedFleet";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [visiblePage]);

  const search = [
    {
      name: "Actions",
      items: permits("sales-invoices")
        ? [
            {
              id: "new-invoice",
              icon: Plus,
              label: "New invoice",
              run: () => setOpened({ type: "new" }),
            },
          ]
        : [],
    },
    {
      name: "Routes",
      searchOnly: true,
      items: permits("routes-visits")
        ? db.routes.map((row) => ({
            id: row.id,
            icon: Route,
            label: row.name,
            hint: `${row.id} · Van ${row.van}`,
            run: () => openRoute(row),
          }))
        : [],
    },
    {
      name: "Invoices",
      searchOnly: true,
      items: permits("sales-invoices")
        ? db.invoices.map((row) => ({
            id: row.id,
            icon: ReceiptText,
            label: row.id + " · " + customerName(db, row.customerId),
            hint: invoiceStatus(db, row),
            run: () => openInvoice(row),
          }))
        : [],
    },
    {
      name: "Customers",
      searchOnly: true,
      items: permits("customers-credit")
        ? db.customers.map((row) => ({
            id: row.id,
            icon: UsersRound,
            label: row.name,
            hint: row.area,
            run: () => openRecord("customers-credit", row.id),
          }))
        : [],
    },
  ].filter(({ items }) => items.length);

  return (
    <CommandShell
      name="Admin"
      subtitle="Van sales command center"
      depot={db.settings.depot}
      date={dateLabel(db.settings.date)}
      active={visiblePage}
      items={nav
        .filter(({ id }) => permits(id))
        .map((item) => ({
          ...item,
          count:
            item.id === "routes-visits"
              ? allRoutes.filter((route) => route.status === "On route").length
              : item.id === "settlements"
                ? db.settlements.filter((row) => row.status !== "Closed").length
                : undefined,
        }))}
      extraItems={extra.filter(({ id }) => permits(id))}
      settings={permits("settings") ? settings : undefined}
      profile={profile}
      {...appearance}
      search={search}
      alternateHref={preview ? "#fleet-overview" : "/seller"}
      alternateLabel={preview ? "Fleet overview" : "Open Van Seller"}
      notice={notice}
      controls={{
        leading: (isOverview || isMap) && (
          <Dropdown
            label="Filter by route"
            className="command-scope"
            value={activeScope || "all"}
            options={[
              { value: "all", label: "All routes" },
              ...allRoutes.map((row) => ({ value: row.id, label: row.name })),
            ]}
            onChange={(value) => {
              setRouteScope(value === "all" ? "" : value);
              setSelected(null);
            }}
            icon={Store}
          />
        ),
        trailing: (
          <>
            {(isOverview || isMap) && <OrbitSwitch appearance={appearance} />}
            <ActivityButton items={alerts} />
            {permits("sales-invoices") && (
              <button
                type="button"
                className="command-control command-primary command-new"
                aria-label="New invoice"
                onClick={() => setOpened({ type: "new" })}
              >
                <Plus size={16} aria-hidden="true" />
                <span>New invoice</span>
              </button>
            )}
          </>
        ),
      }}
    >
      {preview && (
        <div className="admin-preview-banner">
          <span>
            Previewing access for <strong>{preview.name}</strong>
          </span>
          <Action onClick={() => switchPreview(null)}>
            Return to Super Admin
          </Action>
        </div>
      )}
      <div className="command-page" key={visiblePage}>
        {isOverview ? (
          <Overview
            db={db}
            routes={routes}
            routeScope={activeScope}
            selected={selected}
            setSelected={setSelected}
            permits={permits}
            alerts={alerts}
            openRoute={openRoute}
            openInvoice={openInvoice}
            appearance={appearance}
          />
        ) : isMap ? (
          <RouteAtlas
            settings={appearance.preferences}
            onSettingChange={appearance.setPreference}
            selected={selected}
            onSelect={setSelected}
            activeRoutes={routes}
            expanded
            onDetails={permits("routes-visits") ? openRoute : undefined}
          />
        ) : (
          <Module
            key={revision}
            page={visiblePage}
            db={db}
            commit={commit}
            initialId={request?.page === visiblePage ? request.id : undefined}
            appearance={appearance}
            preview={switchPreview}
            canReset={!preview}
            resetDemo={() => {
              if (!commit(seedWorkspace(), "Original demo data restored."))
                return;
              clearSellerDrafts();
              setRequest(null);
              setRevision((value) => value + 1);
            }}
          />
        )}
      </div>
      {opened?.type === "new" && permits("sales-invoices") && (
        <InvoiceForm
          db={db}
          commit={commit}
          close={() => setOpened(null)}
          onIssued={(id) => setOpened({ type: "invoice", id })}
        />
      )}
      {opened?.type === "invoice" && invoice && permits("sales-invoices") && (
        <InvoiceDetail
          db={db}
          row={invoice}
          close={() => setOpened(null)}
          pay={
            permits("collections")
              ? () => setOpened({ type: "pay", id: invoice.id })
              : undefined
          }
        />
      )}
      {opened?.type === "pay" && invoice && permits("collections") && (
        <ReceiptForm
          db={db}
          commit={commit}
          close={() => setOpened(null)}
          invoiceId={invoice.id}
        />
      )}
    </CommandShell>
  );
}
