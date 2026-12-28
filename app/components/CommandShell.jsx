"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  ChevronRight,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  Truck,
  X,
} from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import { themes } from "../demo";
import { Action, Dropdown } from "./AdminUI";

export function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Mark({ size = 34 }) {
  return (
    <svg
      className="command-mark"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" />
      <path d="M9 24 17 12h4l-8 12zm7 0 8-12h4l-8 12z" />
    </svg>
  );
}

const preferenceKey = "unifiedfleet-dashboard-preferences";
const defaults = {
  motion: "full",
  intro: true,
  buildings: true,
  routes: true,
  labels: true,
  orbit: true,
};
const ReplayIntro = createContext(null);

function storedPreferences() {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(preferenceKey) ?? "{}"),
    };
  } catch {
    return defaults;
  }
}

export function ReplayIntroButton() {
  const replay = useContext(ReplayIntro);
  return (
    <Action icon={Sparkles} onClick={replay}>
      Play the intro now
    </Action>
  );
}

export function useCommandTheme() {
  const [theme, setTheme] = useState("default");
  const [preferences, setPreferences] = useState(defaults);
  const applyTheme = useCallback((next) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement)
          .getPropertyValue("--bg")
          .trim(),
      );
    try {
      localStorage.setItem("unifiedfleet-theme", next);
    } catch {}
  }, []);
  useEffect(() => {
    function syncPreferences() {
      const saved = storedPreferences();
      document.documentElement.dataset.motion = saved.motion;
      setPreferences(saved);
    }
    function syncTabs(event) {
      if (event.key === preferenceKey) syncPreferences();
    }
    const timer = setTimeout(() => {
      syncPreferences();
      try {
        const saved = localStorage.getItem("unifiedfleet-theme");
        if (saved && Object.hasOwn(themes, saved)) applyTheme(saved);
      } catch {}
    }, 0);
    window.addEventListener("storage", syncTabs);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", syncTabs);
    };
  }, [applyTheme]);
  function setPreference(key, value) {
    const next = { ...preferences, [key]: value };
    document.documentElement.dataset.motion = next.motion;
    setPreferences(next);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(next));
    } catch {}
  }
  function toggleTheme(event) {
    const next = theme === "light" ? "default" : "light";
    const bounds = event?.currentTarget.getBoundingClientRect();
    if (
      preferences.motion === "reduced" ||
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      applyTheme(next);
      return;
    }
    document.documentElement.style.setProperty(
      "--theme-x",
      (bounds ? bounds.x + bounds.width / 2 : innerWidth / 2) + "px",
    );
    document.documentElement.style.setProperty(
      "--theme-y",
      (bounds ? bounds.y + bounds.height / 2 : 0) + "px",
    );
    document.startViewTransition(() => applyTheme(next));
  }
  return { theme, applyTheme, toggleTheme, preferences, setPreference };
}

function Intro({ phase, landing, mark, subtitle }) {
  return (
    <div
      className="command-intro"
      data-phase={phase}
      role="status"
      aria-label="Opening UnifiedFleet"
    >
      <div className="command-intro-grid" />
      <div className="command-intro-center">
        <div ref={mark} className="command-intro-mark" style={landing}>
          <Mark size={76} />
        </div>
        <div className="command-intro-word" aria-hidden="true" translate="no">
          {[..."UnifiedFleet"].map((letter, index) => (
            <span key={index} style={{ "--letter": index }}>
              {letter}
            </span>
          ))}
        </div>
        <p>{subtitle}</p>
        <div className="command-intro-scan">
          <i />
        </div>
      </div>
    </div>
  );
}

function Palette({ open, close, sections }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  const visible = sections.filter((section) => needle || !section.searchOnly);
  const results = new Map(
    visible.flatMap((section) => section.items.map((item) => [item.id, item])),
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogBackdrop className="admin-backdrop" />
      <DialogContent className="command-palette">
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <Command
          query={query}
          filter={false}
          onQueryChange={setQuery}
          onAction={(id) => {
            const item = results.get(id);
            if (!item) return;
            close();
            item.run();
          }}
        >
          <div className="command-palette-input">
            <Search size={18} aria-hidden="true" />
            <CommandInput
              aria-label="Search commands and records"
              autoComplete="off"
              placeholder="Search or run a command…"
            />
            <button
              type="button"
              className="command-key"
              onClick={close}
              aria-label="Close search"
            >
              Esc
            </button>
          </div>
          <CommandEmpty className="command-palette-empty">
            No matches found.
          </CommandEmpty>
          <CommandList className="command-palette-results">
            {visible.map(({ name, items }) => {
              const matches = items
                .filter(
                  (item) =>
                    !needle ||
                    (item.label + " " + (item.hint ?? ""))
                      .toLocaleLowerCase()
                      .includes(needle),
                )
                .slice(0, 10);
              if (!matches.length) return null;
              return (
                <CommandGroup key={name}>
                  <CommandGroupLabel>{name}</CommandGroupLabel>
                  {matches.map(({ id, label, hint, icon: Icon }) => (
                    <CommandItem
                      key={id}
                      value={id}
                      className="command-palette-item"
                    >
                      {Icon && <Icon size={16} aria-hidden="true" />}
                      <span>{label}</span>
                      {hint && <small>{hint}</small>}
                      <ChevronRight size={14} aria-hidden="true" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
        <div className="command-palette-foot">
          <ArrowUp size={12} aria-hidden="true" />
          <ArrowDown size={12} aria-hidden="true" /> Navigate <kbd>↵</kbd> Open
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspacePopover({
  label,
  title,
  className = "",
  trigger,
  children,
  ...props
}) {
  return (
    <Popover>
      <PopoverTrigger {...props} className={className} aria-label={label}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent className="command-popover" align="end" sideOffset={8}>
        <PopoverTitle>{title}</PopoverTitle>
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function ActivityButton({ items }) {
  return (
    <WorkspacePopover
      label={
        items.length ? `Notifications, ${items.length} open` : "Notifications"
      }
      title="Notifications"
      className="command-control command-icon"
      trigger={
        <>
          <Bell size={16} aria-hidden="true" />
          {items.length > 0 && (
            <span className="command-bell-count">{items.length}</span>
          )}
        </>
      }
    >
      {items.length ? (
        items.map(({ id, href, title, detail }) => (
          <PopoverClose
            key={id}
            className="command-popover-item"
            render={<a href={href} />}
          >
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <ChevronRight size={14} aria-hidden="true" />
          </PopoverClose>
        ))
      ) : (
        <p className="command-popover-empty">You’re all caught up.</p>
      )}
    </WorkspacePopover>
  );
}

export function CommandShell({
  name,
  subtitle,
  depot,
  date,
  active,
  items,
  extraItems = [],
  settings,
  controls,
  profile,
  theme,
  applyTheme,
  toggleTheme,
  search,
  alternateHref,
  alternateLabel,
  notice,
  children,
}) {
  const [palette, setPalette] = useState(false);
  const [intro, setIntro] = useState("waiting");
  const [landing, setLanding] = useState({});
  const drawer = useRef(null);
  const logo = useRef(null);
  const mobileLogo = useRef(null);
  const mark = useRef(null);
  const timers = useRef([]);
  const searchButton = useRef(null);
  const activeIndex = items.findIndex(({ id }) => id === active);
  const page =
    [...items, ...extraItems].find(({ id }) => id === active) ?? settings;

  const playIntro = useCallback(() => {
    timers.current.forEach(clearTimeout);
    if (
      document.documentElement.dataset.motion === "reduced" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setIntro("");
      return;
    }
    setIntro("drawing");
    timers.current = [
      setTimeout(() => {
        const source = mark.current?.getBoundingClientRect();
        const target = (
          logo.current?.getClientRects().length
            ? logo.current
            : mobileLogo.current
        )?.getBoundingClientRect();
        if (source && target) {
          setLanding({
            "--fly-x":
              target.x + target.width / 2 - source.x - source.width / 2 + "px",
            "--fly-y":
              target.y +
              target.height / 2 -
              source.y -
              source.height / 2 +
              "px",
          });
        }
        setIntro("flying");
      }, 1450),
      setTimeout(() => setIntro(""), 2400),
    ];
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      const saved = storedPreferences();
      if (saved.intro && saved.motion !== "reduced") playIntro();
      else setIntro("");
    }, 0);
    return () => {
      clearTimeout(timer);
      timers.current.forEach(clearTimeout);
    };
  }, [playIntro]);

  useEffect(() => {
    const dialog = drawer.current;
    function dismissDrawer() {
      if (dialog?.open) dialog.close();
    }
    window.addEventListener("hashchange", dismissDrawer);
    return () => window.removeEventListener("hashchange", dismissDrawer);
  }, []);

  useEffect(() => {
    function onKey(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k")
        return;
      event.preventDefault();
      if (!document.querySelector('[aria-modal="true"], dialog[open]'))
        setPalette(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function closePalette() {
    setPalette(false);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body)
        searchButton.current?.focus({ preventScroll: true });
    });
  }

  function links(list, compact) {
    return list.map(({ id, label, icon: Icon, count }) => (
      <a
        className="command-rail-link"
        href={"#" + id}
        key={id}
        aria-current={active === id ? "page" : undefined}
        aria-label={compact ? label : undefined}
        data-tip={compact ? label : undefined}
        onClick={compact ? undefined : () => drawer.current.close()}
      >
        <Icon size={17} aria-hidden="true" />
        {!compact && <span>{label}</span>}
        {!!count && <span className="command-rail-badge">{count}</span>}
      </a>
    ));
  }

  const navigation = [...items, ...extraItems, ...(settings ? [settings] : [])];
  const sections = [
    {
      name: "Pages",
      items: navigation.map((item) => ({
        ...item,
        run: () => {
          location.hash = item.id;
        },
      })),
    },
    ...search,
    {
      name: "Workspace",
      items: [
        {
          id: "replay-intro",
          label: "Replay the intro",
          icon: Truck,
          run: playIntro,
        },
      ],
    },
  ];

  return (
    <div className="command-shell" data-intro={intro || undefined}>
      <a
        href="#main-content"
        className="skip"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="command-rail">
        <button
          ref={logo}
          type="button"
          className="command-rail-logo"
          aria-label="UnifiedFleet, replay the intro"
          onClick={playIntro}
        >
          <Mark />
        </button>
        <nav className="command-rail-list" aria-label={name + " navigation"}>
          <span
            aria-hidden="true"
            className="command-rail-indicator"
            style={{ "--rail-y": Math.max(0, activeIndex) * 52 + "px" }}
            hidden={activeIndex < 0}
          />
          {links(items, true)}
        </nav>
        <div className="command-rail-foot">
          <button
            type="button"
            className="command-rail-link"
            data-tip="Switch theme"
            aria-label="Switch theme"
            onClick={toggleTheme}
          >
            {theme === "light" ? (
              <Moon size={18} aria-hidden="true" />
            ) : (
              <Sun size={18} aria-hidden="true" />
            )}
          </button>
          {extraItems.length > 0 && (
            <button
              type="button"
              className="command-rail-link"
              data-tip="All modules"
              aria-label="All modules"
              aria-haspopup="dialog"
              onClick={() => drawer.current.showModal()}
            >
              <Menu size={17} aria-hidden="true" />
            </button>
          )}
          {settings && links([settings], true)}
        </div>
      </aside>
      <dialog
        className="command-drawer"
        ref={drawer}
        aria-label={name + " navigation"}
        onClick={(event) => {
          if (event.target === drawer.current) drawer.current.close();
        }}
      >
        <div className="command-drawer-head">
          <Mark size={28} />
          <strong translate="no">UnifiedFleet</strong>
          <button
            type="button"
            className="command-control command-icon"
            aria-label="Close navigation"
            onClick={() => drawer.current.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Workspace pages">{links(navigation, false)}</nav>
        <Link className="command-rail-link" href={alternateHref}>
          <Truck size={17} aria-hidden="true" />
          {alternateLabel}
        </Link>
      </dialog>
      <div className="command-main">
        <header className="command-topbar">
          <button
            type="button"
            className="command-control command-icon command-menu"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            onClick={() => drawer.current.showModal()}
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <button
            ref={mobileLogo}
            type="button"
            className="command-mobile-logo"
            aria-label="UnifiedFleet, replay the intro"
            onClick={playIntro}
          >
            <Mark size={28} />
            <span translate="no">UnifiedFleet</span>
          </button>
          <div className="command-crumb">
            <span>{depot}</span>
            <i>/</i>
            <strong>{page?.title ?? page?.label ?? name}</strong>
          </div>
          <div className="command-live">
            <i aria-hidden="true" />
            <b>DEMO</b>
            <span>{date}</span>
          </div>
          <div className="command-tools">
            {controls.leading}
            <button
              ref={searchButton}
              type="button"
              className="command-control command-search"
              aria-label="Search and commands"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={() => setPalette(true)}
            >
              <Search size={16} aria-hidden="true" />
              <span>{controls.searchLabel ?? "Search routes, invoices…"}</span>
              <kbd className="command-key">⌘K</kbd>
            </button>
            {controls.trailing}
            <WorkspacePopover
              label={"Account, " + profile.name}
              title={profile.name}
              className="command-avatar"
              trigger={initials(profile.name)}
            >
              <p className="command-popover-empty">{profile.role}</p>
              <Dropdown
                label="Dashboard theme"
                options={Object.entries(themes).map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={theme}
                onChange={applyTheme}
              />
              <Link className="command-popover-item" href={alternateHref}>
                <Truck size={16} aria-hidden="true" />
                {alternateLabel}
                <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </WorkspacePopover>
          </div>
        </header>
        <main
          id="main-content"
          className="command-content"
          tabIndex={-1}
          inert={intro === "drawing" || intro === "waiting"}
        >
          <ReplayIntro.Provider value={playIntro}>
            {children}
          </ReplayIntro.Provider>
        </main>
      </div>
      <div className="admin-toast" role="status">
        {notice && <span>{notice}</span>}
      </div>
      {palette && (
        <Palette open={palette} close={closePalette} sections={sections} />
      )}
      {intro && (
        <Intro
          phase={intro}
          mark={mark}
          landing={landing}
          subtitle={subtitle}
        />
      )}
    </div>
  );
}
