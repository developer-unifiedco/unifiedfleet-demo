import { Truck, MapPin, LocateFixed } from "lucide-react";
import { routes } from "../demo";

function intersection(col, row) {
  const x = col * 21 + row * 3.3 + 6 * Math.sin(row * 0.65 + col * 0.36);
  const y = row * 14 - col * 2.8 + 5 * Math.sin(col * 0.63 + row * 0.22);
  return [Math.round(x), Math.round(y)];
}
const streets = [];
for (let y = -4; y < 27; y++) {
  for (let x = -6; x < 31; x++) {
    const vertices = [
      [x, y],
      [x + 1, y],
      [x + 1, y + 1],
      [x, y + 1],
    ].map(([c, r]) => intersection(c, r));
    const corners = vertices.map((point) => point.join(","));
    streets.push(
      <polygon
        key={x + "/" + y}
        points={corners.join(" ")}
        className={(x * 13 + y * 7) % 17 === 0 ? "park-block" : "city-block"}
      />,
    );
  }
}
const avenues = [
  "M-20 99 Q105 128 186 105 T387 72 T638 25",
  "M-22 239 Q91 185 171 182 T338 152 Q420 134 487 154 T635 118",
  "M59 -18 Q68 54 100 99 T172 183 L211 264",
  "M319 -10 Q293 49 291 106 T328 210 L344 270",
  "M505 -20 Q464 45 495 123 T542 265",
];
const labels = [
  [47, 69, "FRAZER TOWN"],
  [218, 43, "Ulsoor Lake"],
  [63, 200, "SHIVAJINAGAR"],
  [172, 134, "ULSOOR"],
  [411, 52, "INDIRANAGAR"],
  [430, 233, "DOMLUR"],
  [269, 242, "RICHMOND TOWN"],
];
export default function RouteAtlas({ selected, onSelect, activeRoutes }) {
  const mapped = routes
    .filter((route) => activeRoutes.some((row) => row.id === route.id))
    .map((route) => ({
      ...route,
      name: activeRoutes.find((row) => row.id === route.id)?.name ?? route.name,
    }));
  return (
    <section className="card panel atlas-card">
      <header className="panel-head">
        <div className="flex items-center gap-2">
          <MapPin size={17} />
          <h2>Route monitor</h2>
        </div>
        <span className="panel-note">
          <LocateFixed size={13} /> Bengaluru
        </span>
      </header>
      <div className="atlas">
        <svg
          viewBox="0 0 600 255"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Illustrative Bengaluru route map with three featured sales vans"
        >
          <rect width="600" height="255" fill="var(--land)" />
          <g>{streets}</g>
          <defs>
            <pattern
              id="footprints"
              width="13"
              height="10"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-9)"
            >
              <path
                d="M2 2h5v3H2z M8 7h3v2H8z"
                fill="var(--artery)"
                opacity=".32"
              />
            </pattern>
          </defs>
          <rect width="600" height="255" fill="url(#footprints)" />
          <path
            className="lake"
            d="M181 16Q190 25 183 36L174 49Q176 59 190 60Q200 59 205 66Q216 70 232 57Q248 51 246 36L256 18 244 10Z"
          />
          <g fill="none" strokeLinecap="round">
            {avenues.map((d) => (
              <g key={d}>
                <path d={d} stroke="var(--land)" strokeWidth="6" />
                <path d={d} stroke="var(--artery)" strokeWidth="2.4" />
              </g>
            ))}
          </g>
          <g className="map-label">
            {labels.map(([x, y, n]) => (
              <text key={n} x={x} y={y} textAnchor="middle">
                {n}
              </text>
            ))}
          </g>
          {mapped.map((r) => (
            <g key={r.id} opacity={selected && selected !== r.id ? 0.24 : 1}>
              <path
                d={r.path}
                fill="none"
                stroke="var(--land)"
                strokeWidth="6"
                strokeLinejoin="round"
              />
              <path
                d={r.path}
                fill="none"
                stroke={r.color}
                strokeWidth="3.1"
                strokeLinejoin="round"
              />
              {r.path
                .slice(1)
                .split(" ")
                .reduce(
                  (a, v, i, arr) =>
                    i % 4 === 0 && i + 1 < arr.length
                      ? [...a, [v, arr[i + 1]]]
                      : a,
                  [],
                )
                .map(([x, y]) => (
                  <circle
                    key={x + "-" + y}
                    cx={x}
                    cy={y}
                    r="3.4"
                    fill="var(--land)"
                    stroke={r.color}
                    strokeWidth="1.8"
                  />
                ))}
              <g transform={"translate(" + r.pin.join(" ") + ")"}>
                <circle r="20" fill={r.color} opacity=".14" />
                <rect
                  x="-13"
                  y="-12"
                  width="26"
                  height="23"
                  rx="6"
                  fill={r.color}
                />
                <Truck
                  x="-8"
                  y="-9"
                  width="16"
                  height="17"
                  stroke="#102723"
                  strokeWidth="2.1"
                />
              </g>
            </g>
          ))}
        </svg>
        <span className="map-scale">└────┘ 1 km</span>
      </div>
      <footer className="map-legend" aria-label="Highlight a mapped route">
        {mapped.map((r) => (
          <button
            className="route-chip"
            key={r.id}
            aria-pressed={selected === r.id}
            onClick={() => onSelect(selected === r.id ? null : r.id)}
          >
            <i style={{ background: r.color }} />
            {r.name}
          </button>
        ))}
      </footer>
    </section>
  );
}
