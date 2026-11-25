import { useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import { money } from "../demo";

const series = {
  Day: {
    labels: ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"],
    values: [10400, 27600, 62300, 81600, 108200, 124500],
    previous: [8100, 24100, 48200, 71900, 90000, 110765],
    axis: 150000,
  },
  Week: {
    labels: ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"],
    values: [95800, 101400, 111900, 93500, 106400, 110765, 124500],
    previous: [80200, 89100, 107000, 87600, 96600, 101000, 112400],
    axis: 150000,
  },
};
function points(values, axis, min) {
  return values.map((v, i) => [
    48 + (i * 325) / (values.length - 1),
    147 - ((v - min) / (axis - min)) * 126,
  ]);
}
function curve(points) {
  return points.slice(1).reduce(
    (d, [x, y], i) => {
      const [px, py] = points[i],
        mid = (px + x) / 2;
      return (
        d + " C " + mid + " " + py + " " + mid + " " + y + " " + x + " " + y
      );
    },
    "M " + points[0].join(" "),
  );
}
export default function SalesChart({ total = 124500 }) {
  const [period, setPeriod] = useState("Day"),
    [focus, setFocus] = useState(null);
  const sample = series[period],
    data = {
      ...sample,
      values: [...sample.values.slice(0, -1), total],
      axis: Math.max(sample.axis, Math.ceil(total / 150000) * 150000),
    },
    min = Math.min(0, Math.floor(total / 50000) * 50000),
    pts = points(data.values, data.axis, min),
    line = curve(pts);
  return (
    <section className="card panel chart-card">
      <header className="panel-head">
        <div className="flex items-center gap-2">
          <ChartNoAxesCombined size={17} />
          <h2>Sales performance</h2>
        </div>
        <div className="join period">
          {Object.keys(series).map((p) => (
            <button
              className="btn btn-xs join-item"
              aria-pressed={p === period}
              onClick={() => {
                setPeriod(p);
                setFocus(null);
              }}
              key={p}
            >
              {p}
            </button>
          ))}
        </div>
      </header>
      <div className="chart-legend">
        <span>
          <i />
          {period === "Day" ? "Today" : "This week"}
        </span>
        <span>
          <i />
          {period === "Day" ? "Yesterday" : "Last week"}
        </span>
        <small>Sample trend</small>
      </div>
      <div className="chart-wrap">
        <svg
          viewBox="0 0 390 176"
          role="img"
          aria-label={period + " sales comparison, ending at " + money(total)}
        >
          <defs>
            <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--mint)" stopOpacity=".28" />
              <stop offset="1" stopColor="var(--mint)" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <line
                x1="48"
                x2="373"
                y1={147 - i * 42}
                y2={147 - i * 42}
                className="grid-line"
              />
              <text x="38" y={150 - i * 42} textAnchor="end">
                {money(min + (i * (data.axis - min)) / 3)}
              </text>
            </g>
          ))}
          <g key={period} className="chart-reveal">
            <path d={line + " L373 147 L48 147 Z"} fill="url(#chartFill)" />
            <path
              d={curve(points(data.previous, data.axis, min))}
              fill="none"
              stroke="var(--violet)"
              strokeWidth="2"
              strokeDasharray="4 5"
            />
            <path
              d={line}
              fill="none"
              stroke="var(--mint)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {pts.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={focus === i ? 5 : 3}
                fill="var(--panel)"
                stroke="var(--mint)"
                strokeWidth="2"
              />
            ))}
          </g>
          {data.labels.map((s, i) => (
            <text key={s} x={pts[i][0]} y="168" textAnchor="middle">
              {s}
            </text>
          ))}
          {pts.map(([x], i) => (
            <rect
              key={i}
              x={x - 16}
              y="9"
              width="32"
              height="144"
              fill="transparent"
              onMouseEnter={() => setFocus(i)}
              onMouseLeave={() => setFocus(null)}
            />
          ))}
        </svg>
      </div>
      <div className="chart-summary" aria-live="polite">
        <span>
          {focus === null
            ? "Latest sales total"
            : data.labels[focus] + " sales"}
        </span>
        <strong>{money(data.values[focus ?? data.values.length - 1])}</strong>
      </div>
      <details className="chart-data">
        <summary>View chart data</summary>
        <table className="table table-xs">
          <caption className="sr-only">{period} sales comparison</caption>
          <thead>
            <tr>
              <th>Period</th>
              <th>Sales</th>
              <th>Previous</th>
            </tr>
          </thead>
          <tbody>
            {data.labels.map((s, i) => (
              <tr key={s}>
                <td>{s}</td>
                <td>{money(data.values[i])}</td>
                <td>{money(data.previous[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
