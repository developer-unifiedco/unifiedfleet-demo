"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Crosshair,
  Eye,
  Minus,
  Plus,
  Search,
  Truck,
  X,
} from "lucide-react";
import { between, drawCity, homeCamera } from "./routeCity";

const paletteKeys = {
  bg: "bg",
  ground: "ground",
  road: "road",
  bridge: "bridge",
  park: "park",
  water: "water",
  ripple: "ripple",
  tree: "tree",
  roof: "roof",
  edge: "edge",
  sideA: "a",
  sideB: "b",
  sideC: "c",
  sideD: "d",
  window: "window",
  label: "label",
  chip: "chip",
  chipInk: "chip-ink",
};
const layers = ["buildings", "routes", "labels"];

export default function RouteAtlas({
  selected,
  onSelect,
  activeRoutes,
  href,
  expanded = false,
  onDetails,
  settings,
  onSettingChange,
}) {
  const canvas = useRef(null);
  const current = useRef(null);
  const camera = useRef({ ...homeCamera });
  const lastInput = useRef(0);
  const drag = useRef(new Map());
  const pinch = useRef(null);
  const hits = useRef([]);
  const [flat, setFlat] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const active = activeRoutes.find((route) => route.id === selected);
  const result = activeRoutes.filter(
    (route) =>
      (filter === "All" || route.status === filter) &&
      `${route.id} ${route.name} ${route.seller ?? ""} ${route.van}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    current.current = {
      routes: activeRoutes,
      selected,
      flat,
      expanded,
      settings,
    };
  }, [activeRoutes, expanded, flat, selected, settings]);

  useEffect(() => {
    const node = canvas.current;
    const context = node.getContext("2d");
    if (!context) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () =>
      reduce.matches || document.documentElement.dataset.motion === "reduced";
    let size,
      palette,
      light,
      frame,
      staticFrame,
      visible = true,
      last = 0;
    const born = performance.now();
    function readTheme() {
      const root = document.documentElement;
      const computed = getComputedStyle(root);
      palette = Object.fromEntries(
        Object.entries(paletteKeys).map(([key, value]) => [
          key,
          computed.getPropertyValue("--city-" + value).trim(),
        ]),
      );
      light = root.dataset.theme === "light";
      staticFrame = null;
    }
    function measure() {
      const { width: w, height: h } = node.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio, 1.75);
      node.width = Math.round(w * dpr);
      node.height = Math.round(h * dpr);
      size = { w, h, dpr };
      staticFrame = null;
    }
    readTheme();
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    const themeObserver = new MutationObserver(readTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-motion"],
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(node);
    function animate(now) {
      frame = requestAnimationFrame(animate);
      const props = current.current;
      if (!props || !visible || !size.w || !size.h || now - last < 32) return;
      const delta = Math.min(48, now - last);
      last = now;
      const cam = camera.current;
      const goal = props.flat ? 0 : homeCamera.pitch;
      const still = reduced();
      if (!drag.current.size)
        cam.pitch += (goal - cam.pitch) * (still ? 1 : 0.15);
      if (
        props.settings.orbit &&
        !props.flat &&
        !still &&
        now - lastInput.current > 2600
      )
        cam.yaw += delta * 0.000035;
      if (still) {
        const cameraKey = [cam.yaw, cam.pitch, cam.zoom, cam.x, cam.y].join(
          ",",
        );
        if (staticFrame?.cameraKey === cameraKey && staticFrame.props === props)
          return;
        staticFrame = { cameraKey, props };
      } else {
        staticFrame = null;
      }
      context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      hits.current = drawCity(
        context,
        { ...size, elapsed: now - born },
        cam,
        palette,
        props.routes,
        {
          ...props.settings,
          flat: props.flat,
          selected: props.selected,
          reduced: still,
          inset: props.expanded,
          light,
        },
      );
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      themeObserver.disconnect();
      visibility.disconnect();
    };
  }, []);

  useEffect(() => {
    const node = canvas.current;
    function wheel(event) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * 0.009));
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);

  function zoom(factor) {
    camera.current.zoom = between(camera.current.zoom * factor, 0.75, 3.7);
    lastInput.current = performance.now();
  }
  function pan(x, y) {
    const cam = camera.current;
    const speed = 1.45 / cam.zoom;
    cam.x = between(
      cam.x + (x * Math.cos(cam.yaw) + y * Math.sin(cam.yaw)) * speed,
      -520,
      520,
    );
    cam.y = between(
      cam.y + (-x * Math.sin(cam.yaw) + y * Math.cos(cam.yaw)) * speed,
      -350,
      350,
    );
    lastInput.current = performance.now();
  }
  function pointerDown(event) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      total: 0,
      pan: event.shiftKey || flat,
    });
    if (drag.current.size === 2) {
      const [a, b] = [...drag.current.values()];
      pinch.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: camera.current.zoom,
      };
      a.total = b.total = 8;
    }
    lastInput.current = performance.now();
  }
  function pointerMove(event) {
    const point = drag.current.get(event.pointerId);
    if (!point) return;
    const x = event.clientX - point.x,
      y = event.clientY - point.y;
    point.total += Math.hypot(x, y);
    point.x = event.clientX;
    point.y = event.clientY;
    if (pinch.current && drag.current.size === 2) {
      const [a, b] = [...drag.current.values()];
      camera.current.zoom = between(
        (pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) /
          Math.max(1, pinch.current.distance),
        0.75,
        3.7,
      );
    } else if (point.total > 3) {
      if (point.pan) pan(-x, -y);
      else {
        camera.current.yaw += x * 0.006;
        camera.current.pitch = between(
          camera.current.pitch - y * 0.004,
          0.16,
          1.24,
        );
      }
    }
    lastInput.current = performance.now();
  }
  function pointerEnd(event) {
    const point = drag.current.get(event.pointerId);
    drag.current.delete(event.pointerId);
    pinch.current = null;
    if (!point || point.total > 5 || event.type === "pointercancel") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const hit = hits.current.find(
      ({ x, y }) =>
        Math.hypot(
          x - (event.clientX - rect.left),
          y - (event.clientY - rect.top),
        ) < 15,
    );
    if (hit) onSelect(hit.id === selected ? null : hit.id);
  }

  function toggle(layer) {
    onSettingChange(layer, !settings[layer]);
  }

  return (
    <section
      className={"command-card city-panel" + (expanded ? " city-expanded" : "")}
      aria-label="Route map"
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerEnd}
        onPointerCancel={pointerEnd}
      />
      {expanded ? (
        <>
          <h1 className="sr-only">Live route map</h1>
          <aside className="city-fleet">
            <h2>Fleet</h2>
            <p>
              {
                activeRoutes.filter((route) => route.status === "On route")
                  .length
              }{" "}
              on the road · {activeRoutes.length} scheduled
            </p>
            <label className="city-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Find a van or route"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a van or route"
              />
            </label>
            <div className="city-filters" aria-label="Filter routes">
              {["All", "On route", "Planned", "Complete"].map((status) => (
                <button
                  type="button"
                  key={status}
                  aria-pressed={filter === status}
                  onClick={() => setFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
            <div className="city-fleet-list">
              {result.length ? (
                result.map((route) => (
                  <button
                    type="button"
                    key={route.id}
                    aria-pressed={selected === route.id}
                    onClick={() =>
                      onSelect(selected === route.id ? null : route.id)
                    }
                  >
                    <span className="city-vehicle">
                      <Truck size={16} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{route.name}</strong>
                      <small>
                        Van {route.van} · {route.seller || "Unassigned"}
                      </small>
                    </span>
                    <small>{route.status}</small>
                  </button>
                ))
              ) : (
                <p>No routes match your search.</p>
              )}
            </div>
          </aside>
          <div className="city-layers" aria-label="Map layers">
            {layers.map((layer) => (
              <button
                type="button"
                key={layer}
                aria-pressed={settings[layer]}
                onClick={() => toggle(layer)}
              >
                {layer[0].toUpperCase() + layer.slice(1)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <header className="city-head">
          <div>
            <h2>Route map</h2>
            <p>Drag to orbit · pinch or Ctrl-scroll to zoom</p>
          </div>
          {href && (
            <a href={href} className="command-control command-small">
              Open {href === "#stops" ? "stops" : "route map"}{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
        </header>
      )}
      {active && (
        <div className="city-selection">
          <button
            type="button"
            aria-label="Clear selected route"
            onClick={() => onSelect(null)}
          >
            <X size={15} aria-hidden="true" />
          </button>
          <h3>{active.name}</h3>
          <p>
            Van {active.van} · {active.status}
          </p>
          <small>
            {active.done} / {active.stops} stops completed
          </small>
          {onDetails && (
            <button
              type="button"
              className="command-control command-small"
              onClick={() => onDetails(active)}
            >
              Open route
            </button>
          )}
        </div>
      )}
      {!expanded && (
        <div className="city-legend" aria-label="Routes on the map">
          {activeRoutes.map((route) => (
            <button
              type="button"
              key={route.id}
              aria-pressed={route.id === selected}
              onClick={() => onSelect(route.id === selected ? null : route.id)}
            >
              <i data-status={route.status} aria-hidden="true" />
              {route.name}
              <b>
                {route.done}/{route.stops}
              </b>
            </button>
          ))}
          {!activeRoutes.length && <span>No scheduled routes</span>}
        </div>
      )}
      <div className="city-tools" aria-label="Map controls">
        {expanded && (
          <div className="city-pan">
            <button
              type="button"
              aria-label="Pan map left"
              onClick={() => pan(-45, 0)}
            >
              <ArrowLeft size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Pan map right"
              onClick={() => pan(45, 0)}
            >
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Pan map up"
              onClick={() => pan(0, -45)}
            >
              <ArrowUp size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Pan map down"
              onClick={() => pan(0, 45)}
            >
              <ArrowDown size={14} aria-hidden="true" />
            </button>
          </div>
        )}
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.23)}>
          <Plus size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => zoom(1 / 1.23)}
        >
          <Minus size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="3D view"
          aria-pressed={!flat}
          onClick={() => {
            if (flat) camera.current.yaw = homeCamera.yaw;
            else camera.current.yaw = 0;
            setFlat(!flat);
          }}
        >
          {flat ? "2D" : "3D"}
        </button>
        {expanded && (
          <button
            type="button"
            aria-label="Slow orbit"
            aria-pressed={settings.orbit}
            onClick={() => toggle("orbit")}
          >
            <Eye size={16} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-label="Reset map camera"
          onClick={() => {
            camera.current = flat
              ? { ...homeCamera, yaw: 0, pitch: 0 }
              : { ...homeCamera };
            lastInput.current = performance.now();
          }}
        >
          <Crosshair size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
