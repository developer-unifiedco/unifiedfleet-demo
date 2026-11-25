"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  BellRing,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Layers3,
  MapPin,
  Menu,
  Monitor,
  Route,
  Store,
  TriangleAlert,
  Truck,
  X,
} from "lucide-react";
import { groups, money, routes as mapRoutes, themes } from "./demo";
import { Action, Dropdown } from "./components/AdminUI";
import {
  byId,
  cashForRoute,
  dateLabel,
  menuItems,
  report,
  routeName,
  seedWorkspace,
  slug,
} from "./workspace";
import Module from "./modules";
import SalesChart from "./components/SalesChart";
import RouteAtlas from "./components/RouteAtlas";

import { clearSellerDrafts, useWorkspace } from "./useWorkspace";

const home = menuItems[0][0];

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((value) => value[0].toUpperCase())
    .join("");
function Brand() {
  return (
    <span className="brand" translate="no">
      <Image src="/icon.svg" width={34} height={34} alt="" unoptimized />
      Unified<span>Fleet</span>
    </span>
  );
}
function Sidebar({ active, close, db, profile, permitted }) {
  return (
    <div className="navigation">
      <div className="brandline">
        <Brand />
        {close && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={close}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        )}
      </div>
      <div className="depot">
        <span className="depot-icon">
          <Store size={18} />
        </span>
        <div>
          <strong>{db.settings.depot}</strong>
          <small>{db.settings.name} workspace</small>
        </div>
      </div>
      <nav aria-label="Main navigation">
        {groups
          .filter((g) => g.items.some(([name]) => permitted(name)))
          .map((g) => (
            <section key={g.name}>
              <h2>{g.name}</h2>
              <ul className="menu">
                {g.items
                  .filter(([name]) => permitted(name))
                  .map(([name, Icon]) => (
                    <li key={name}>
                      <a
                        href={"#" + slug(name)}
                        aria-current={name === active ? "page" : undefined}
                        onClick={close}
                      >
                        <Icon size={16} aria-hidden="true" />
                        {name}
                      </a>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
      </nav>
      <div className="profile">
        <span className="avatar placeholder">
          <b>{initials(profile.name)}</b>
        </span>
        <div>
          <strong>{profile.name}</strong>
          <small>{profile.role}</small>
        </div>
      </div>
    </div>
  );
}
function Metrics({ db }) {
  const totals = report(db, (row) => row.date === db.settings.date);
  const metrics = [
    [
      "Net sales",
      money(totals.sales),
      totals.count,
      "invoices",
      CircleDollarSign,
      "mint",
      [13, 11, 12, 8, 9, 5, 7, 3, 2],
    ],
    [
      "Collections",
      money(totals.collected),
      money(totals.outstanding),
      "outstanding today",
      Banknote,
      "blue",
      [15, 14, 11, 12, 7, 8, 6, 7, 2],
    ],
    [
      "Vans on route",
      db.routes.filter(
        (r) => r.status === "On route" && r.date === db.settings.date,
      ).length,
      "of " + db.vans.length,
      "fleet vehicles",
      Truck,
      "violet",
      null,
    ],
    [
      "Open settlements",
      db.settlements.filter((row) => row.status !== "Closed").length,
      db.settlements.filter((row) => row.status === "Needs review").length,
      "need review",
      ClipboardCheck,
      "amber",
      null,
    ],
  ];
  return (
    <div className="metrics">
      {metrics.map(([name, value, detail, context, Icon, tone, line]) => (
        <article className={"card metric " + tone} key={name}>
          <div className="metric-label">
            <span className="metric-icon">
              <Icon size={16} />
            </span>
            {name}
          </div>
          <div className="metric-row">
            <strong>{value}</strong>
            {line && (
              <svg
                width="76"
                height="28"
                viewBox="0 0 76 28"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  points={line
                    .map((p, i) => i * 9 + "," + (p * 1.3 + 2))
                    .join(" ")}
                />
              </svg>
            )}
          </div>
          <div className="metric-detail">
            <b>{detail}</b> {context}
          </div>
        </article>
      ))}
    </div>
  );
}
function RouteActivity({ selected, routes }) {
  return (
    <section className="panel card">
      <header className="panel-head">
        <div className="flex items-center gap-2">
          <Route size={17} />
          <h2>Route activity</h2>
        </div>
        <span className="panel-note">{routes.length} scheduled</span>
      </header>
      <div className="table-scroll">
        <table className="table route-table">
          <thead>
            <tr>
              <th>Route / seller</th>
              <th>Van</th>
              <th>Stops</th>
              <th>Net sales</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {!routes.length && (
              <tr>
                <td colSpan={5}>No routes scheduled for this business date.</td>
              </tr>
            )}
            {routes.map((r) => (
              <tr key={r.id} data-highlight={r.id === selected}>
                <td>
                  <div className="route-cell">
                    <span className="route-code" style={{ color: r.color }}>
                      {r.id}
                    </span>
                    <div>
                      <strong>{r.name}</strong>
                      <small>{r.seller}</small>
                    </div>
                  </div>
                </td>
                <td>Van {r.van}</td>
                <td>
                  <div className="stop-count">
                    {r.done} / {r.stops}
                  </div>
                  <progress
                    className="progress"
                    max={r.stops}
                    value={r.done}
                    aria-label={r.name + " stops completed"}
                    style={{ color: r.color }}
                  />
                </td>
                <td>{money(r.sales)}</td>
                <td>
                  <span
                    className={
                      "badge status " +
                      (r.status === "Complete" ? "complete" : "")
                    }
                  >
                    <i />
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function Attention({ db, permitted }) {
  const issues = [
    ...db.loads
      .filter((row) => row.status === "Variance")
      .map((row) => ({
        id: row.id,
        title: "Stock handover variance",
        van: row.van,
        description:
          row.dispatch - row.received + " missing units on " + row.id,
        destination: "van-loading",
      })),
    ...db.settlements
      .filter((row) => row.status !== "Closed")
      .map((row) => {
        const variance =
          row.countedCash === undefined
            ? 0
            : row.countedCash - cashForRoute(db, row.routeId);
        return {
          id: row.id,
          title: variance ? "Cash variance" : "Pending settlement",
          van: row.van,
          description: variance
            ? money(Math.abs(variance)) +
              (variance < 0 ? " short" : " over") +
              " on " +
              routeName(db, row.routeId) +
              "."
            : routeName(db, row.routeId) + " route still has an open handover.",
          destination: "settlements",
        };
      }),
  ].filter((row) =>
    permitted(
      row.destination === "settlements" ? "Settlements" : "Van loading",
    ),
  );
  return (
    <section className="panel card attention">
      <header className="panel-head">
        <div className="flex items-center gap-2">
          <BellRing size={17} />
          <h2>Needs attention</h2>
        </div>
        <span className="issue-count">{issues.length}</span>
      </header>
      {!issues.length && (
        <p className="admin-padding">No open exceptions to review.</p>
      )}
      {issues.map((row) => (
        <a
          href={"#" + row.destination}
          className="issue issue-link"
          key={row.id}
        >
          <span
            className={
              "issue-icon " + (row.title.startsWith("Pending") ? "blue" : "")
            }
          >
            {row.title.startsWith("Pending") ? (
              <Clock3 size={17} />
            ) : (
              <TriangleAlert size={17} />
            )}
          </span>
          <div>
            <h3>
              {row.title} <span>Van {row.van}</span>
            </h3>
            <p>{row.description}</p>
          </div>
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      ))}
    </section>
  );
}

function Overview({ db, permitted }) {
  const [selected, setSelected] = useState(null);
  const routes = db.routes
    .filter((row) => row.date === db.settings.date)
    .map((row) => ({
      ...row,
      seller: byId(db.people, row.sellerId)?.name ?? "Unassigned",
      sales: report(
        db,
        (item) => item.routeId === row.id && item.date === db.settings.date,
      ).sales,
      color: byId(mapRoutes, row.id)?.color ?? "var(--mint)",
    }));
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Fleet overview</h1>
          <p>{dateLabel(db.settings.date)}</p>
        </div>
        <span className="location">
          <MapPin size={14} /> {db.settings.depot}
        </span>
      </div>
      <Metrics db={db} />
      <div className="analytics-grid">
        <RouteAtlas
          selected={selected}
          onSelect={setSelected}
          activeRoutes={routes}
        />
        <SalesChart
          total={report(db, (row) => row.date === db.settings.date).sales}
        />
      </div>
      <div className="operations-grid">
        <RouteActivity selected={selected} routes={routes} />
        <Attention db={db} permitted={permitted} />
      </div>
    </>
  );
}
export default function Dashboard() {
  const [theme, setTheme] = useState("default"),
    [active, setActive] = useState(home),
    [loading, setLoading] = useState(true);
  const drawer = useRef(null);
  const [db, saveWorkspace] = useWorkspace();
  const [notice, setNotice] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [revision, setRevision] = useState(0);
  const dismiss = useRef(null);
  const preview = byId(db.users, previewId);
  const profile = preview ?? db.users.find((row) => row.role === "Super Admin");
  const permitted = (name) =>
    !preview || name === home || preview.permissions.includes(slug(name));
  const visiblePage = permitted(active) ? active : home;

  function commit(next, message) {
    const result = saveWorkspace(next);
    if (!result.saved)
      message =
        "The workspace changed in another tab. Reopen the record and try again.";
    else if (!result.persistent)
      message =
        "Changes are available for this session. Browser storage is unavailable.";
    if (message) {
      clearTimeout(dismiss.current);
      setNotice(message);
      dismiss.current = setTimeout(() => setNotice(""), 3600);
    }
    return result.saved;
  }
  function switchPreview(id) {
    setPreviewId(id);
    location.hash = id ? "fleet-overview" : "users-roles";
  }
  function applyTheme(next) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("unifiedfleet-theme", next);
    } catch {}
  }
  useEffect(() => {
    let saved;
    try {
      saved = localStorage.getItem("unifiedfleet-theme");
    } catch {}

    function readPage() {
      const item = menuItems.find(
        ([name]) => slug(name) === location.hash.slice(1),
      );
      setActive(item?.[0] ?? home);
    }
    window.addEventListener("hashchange", readPage);
    const timer = setTimeout(
      () => {
        if (saved && Object.hasOwn(themes, saved)) applyTheme(saved);
        readPage();
        setLoading(false);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750,
    );
    return () => {
      clearTimeout(timer);
      clearTimeout(dismiss.current);
      window.removeEventListener("hashchange", readPage);
    };
  }, []);
  useEffect(() => {
    document.title = visiblePage + " | UnifiedFleet";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [visiblePage]);
  if (loading)
    return (
      <main className="splash" role="status">
        <Brand />
        <div className="load-track">
          <i />
        </div>
        <p>Loading workspace…</p>
      </main>
    );
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.querySelector("main").focus();
        }}
      >
        Skip to content
      </a>
      <aside className="desktop-sidebar">
        <Sidebar
          active={visiblePage}
          db={db}
          profile={profile}
          permitted={permitted}
        />
      </aside>
      <dialog
        className="nav-dialog"
        ref={drawer}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        <Sidebar
          active={visiblePage}
          db={db}
          profile={profile}
          permitted={permitted}
          close={() => drawer.current.close()}
        />
      </dialog>
      <div className="workspace">
        <header className="toolbar">
          <div className="crumb">
            <button
              className="btn mobile-menu"
              onClick={() => drawer.current.showModal()}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <Layers3 className="crumb-icon" size={16} />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{visiblePage}</strong>
          </div>
          <div className="toolbar-right">
            <span className="demo-indicator">
              <i /> Demo workspace
            </span>
            {!preview && (
              <Link
                className="admin-btn workspace-seller-link"
                href="/seller"
                aria-label="Open Van Seller"
              >
                <Truck size={15} aria-hidden="true" />
                <span>Van Seller</span>
              </Link>
            )}
            <Dropdown
              label="Dashboard theme"
              className="toolbar-theme"
              value={theme}
              onChange={applyTheme}
              icon={Monitor}
              options={Object.entries(themes).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <span
              className="avatar-mini"
              title={profile.name + " · " + profile.role}
            >
              {initials(profile.name)}
            </span>
          </div>
        </header>
        <main id="main-content" tabIndex="-1" className="main">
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
          {visiblePage === home ? (
            <Overview db={db} permitted={permitted} />
          ) : (
            <Module
              key={visiblePage + revision}
              page={slug(visiblePage)}
              db={db}
              commit={commit}
              theme={theme}
              onTheme={applyTheme}
              preview={switchPreview}
              canReset={!preview}
              resetDemo={() => {
                if (!commit(seedWorkspace(), "Original demo data restored."))
                  return;
                clearSellerDrafts();
                setRevision((value) => value + 1);
              }}
            />
          )}
        </main>
      </div>
      <div className="admin-toast" role="status">
        {notice && <span>{notice}</span>}
      </div>
    </div>
  );
}
