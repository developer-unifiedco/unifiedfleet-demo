import { useId } from "react";
import { ArrowDown, ArrowUp, Banknote, CircleDot } from "lucide-react";
import { money } from "../demo";

export function Greeting({ title, children, chips = [] }) {
  return (
    <header className="command-greeting">
      <div>
        <h1 aria-label={title}>
          {title.split(" ").map((word, index) => (
            <span key={index} style={{ "--word": index }}>
              {word}
            </span>
          ))}
        </h1>
        <p>{children}</p>
      </div>
      <div className="command-chips">
        {chips.map(([label, value, tone]) => (
          <span key={label}>
            <i style={{ "--tone": tone }} aria-hidden="true" />
            <b>{value}</b> {label}
          </span>
        ))}
      </div>
    </header>
  );
}

export function RollingValue({ value }) {
  return (
    <span className="rolling-value">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {[...String(value)].map((character, index) =>
          /[0-9]/.test(character) ? (
            <span className="rolling-digit" key={index}>
              <span
                style={{
                  "--digit": Number(character),
                  "--digit-delay": index * 24 + "ms",
                }}
              >
                {Array.from({ length: 10 }, (_, digit) => (
                  <span key={digit}>{digit}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={index}>{character}</span>
          ),
        )}
      </span>
    </span>
  );
}

function curve(values) {
  const high = Math.max(1, ...values);
  const low = Math.min(0, ...values);
  const points = values.map((value, index) => [
    4 + (252 * index) / Math.max(1, values.length - 1),
    51 - (44 * (value - low)) / (high - low),
  ]);
  const [x, y] = points[0];
  const segments = points.slice(1).map(([nextX, nextY], index) => {
    const [prevX, prevY] = points[index];
    const center = (prevX + nextX) / 2;
    return `C${center},${prevY} ${center},${nextY} ${nextX},${nextY}`;
  });
  return [`M${x},${y} ${segments.join(" ")}`, points.at(-1)];
}

export function RevenueCard({
  value,
  prior,
  series,
  foot,
  label = "Revenue today",
}) {
  const gradient = useId();
  const [path, [x, y]] = curve(series.length ? series : [0, 0]);
  const change = prior > 0 ? ((value - prior) / prior) * 100 : null;
  const Direction = change < 0 ? ArrowDown : ArrowUp;
  return (
    <section className="command-card command-revenue" aria-label={label}>
      <div className="command-revenue-shine" />
      <svg
        className="command-revenue-route"
        viewBox="0 0 120 120"
        aria-hidden="true"
      >
        <path d="M21 100V49c0-21 16-31 39-31s39 12 39 32c0 17-15 27-37 27H53l45 32" />
        <circle cx="107" cy="109" r="6" />
      </svg>
      <div className="command-revenue-top">
        <h2>
          <Banknote size={15} aria-hidden="true" /> {label}
        </h2>
        {change !== null && (
          <span>
            <Direction size={12} aria-hidden="true" />
            {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>
      <strong className="command-revenue-value">
        <RollingValue value={money(value)} />
      </strong>
      <p>{money(prior)} on the previous day</p>
      <svg
        className="command-spark"
        viewBox="0 0 260 61"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".32" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={path + ` L${x},60 H4Z`} fill={`url(#${gradient})`} />
        <path
          d={path}
          className="command-spark-line"
          pathLength="1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <circle cx={x} cy={y} r="3" fill="currentColor" />
      </svg>
      <div className="command-revenue-foot">
        {foot.map(([name, detail]) => (
          <div key={name}>
            <b>{detail}</b>
            <span>{name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function MiniBars({ values }) {
  const max = Math.max(1, ...values);
  return (
    <div className="command-mini-bars" aria-hidden="true">
      {values.map((value, index) => (
        <i
          key={index}
          style={{ "--height": (value / max) * 100 + "%", "--bar": index }}
        />
      ))}
    </div>
  );
}

export function MetricTile({
  label,
  value,
  note,
  icon: Icon = CircleDot,
  children,
}) {
  return (
    <section className="command-card command-metric-tile">
      <h2>
        <Icon size={14} aria-hidden="true" /> {label}
      </h2>
      <strong>
        <RollingValue value={value} />
      </strong>
      {children}
      <p>{note}</p>
    </section>
  );
}

export function Ring({ value, label, large = false }) {
  return (
    <svg
      className={"command-ring" + (large ? " command-ring-large" : "")}
      viewBox="0 0 76 76"
      role="img"
      aria-label={label}
    >
      <circle cx="38" cy="38" r="30" />
      <circle
        cx="38"
        cy="38"
        r="30"
        pathLength="100"
        transform="rotate(-90 38 38)"
        style={{ "--ring": Math.max(0, Math.min(100, value)) }}
      />
    </svg>
  );
}

export function CardHeading({ title, subtitle, action }) {
  return (
    <header className="command-card-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Distribution({ statuses, total, label }) {
  const segments = [];
  let offset = 0;
  for (const status of statuses) {
    if (!status.count || !total) continue;
    const fraction = (status.count / total) * 100;
    segments.push({ ...status, stroke: Math.max(0, fraction - 0.6), offset });
    offset += fraction;
  }
  return (
    <div className="command-distribution">
      <div className="command-donut">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <circle
            cx="90"
            cy="90"
            r="75"
            fill="none"
            stroke="var(--raised)"
            strokeWidth="17"
          />
          {segments.map(({ label, color, stroke, offset }) => (
            <circle
              key={label}
              cx="90"
              cy="90"
              r="75"
              fill="none"
              stroke={color}
              strokeWidth="17"
              transform="rotate(-90 90 90)"
              pathLength="100"
              strokeDasharray={`${stroke} 100`}
              strokeDashoffset={-offset}
            />
          ))}
        </svg>
        <div>
          <strong>{total}</strong>
          <small>{label}</small>
        </div>
      </div>
      <ul className="command-status-list">
        {statuses.map(({ label, count, color }) => (
          <li key={label}>
            <i style={{ "--tone": color }} aria-hidden="true" />
            {label}
            <b>{count}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Dispatch({
  title = "Dispatch",
  subtitle,
  statuses,
  entries,
  action,
}) {
  const total = statuses.reduce((value, item) => value + item.count, 0);
  return (
    <section className="command-card command-dispatch">
      <CardHeading title={title} subtitle={subtitle} action={action} />
      <div className="command-dispatch-body">
        <div>
          <div className="command-dispatch-bar" aria-hidden="true">
            {total > 0 &&
              statuses
                .filter(({ count }) => count > 0)
                .map(({ label, count, color }) => (
                  <span
                    key={label}
                    style={{ "--portion": count, "--tone": color }}
                  >
                    {count}
                  </span>
                ))}
          </div>
          <ul className="command-status-list">
            {statuses.map(({ label, count, color }) => (
              <li key={label}>
                <i style={{ "--tone": color }} aria-hidden="true" />
                {label}
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </div>
        <div className="command-feed">
          {entries.length ? (
            entries.map(
              ({ id, icon: Icon, label, hint, href, onClick, tone }) => {
                const content = (
                  <>
                    <span className="command-feed-icon" data-tone={tone}>
                      <Icon size={14} aria-hidden="true" />
                    </span>
                    <span>{label}</span>
                    <small>{hint}</small>
                  </>
                );
                if (href)
                  return (
                    <a className="command-feed-row" href={href} key={id}>
                      {content}
                    </a>
                  );
                if (onClick)
                  return (
                    <button
                      className="command-feed-row"
                      type="button"
                      onClick={onClick}
                      key={id}
                    >
                      {content}
                    </button>
                  );
                return (
                  <div className="command-feed-row" key={id}>
                    {content}
                  </div>
                );
              },
            )
          ) : (
            <p>No activity recorded yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}

export function DailyBars({ data, format = money }) {
  const values = data.flatMap(({ value, previous }) => [value, previous]);
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const step = 10 ** Math.floor(Math.log10(max - min));
  const top = Math.ceil(max / step) * step;
  const bottom = Math.floor(min / step) * step;
  const range = top - bottom;
  function barPosition(value) {
    return {
      "--height": (Math.abs(value) / range) * 100 + "%",
      "--bottom": ((Math.min(0, value) - bottom) / range) * 100 + "%",
    };
  }
  return (
    <div className="command-daily-chart">
      <div className="command-chart-axis" aria-hidden="true">
        <span>{format(top)}</span>
        <span>{format((top + bottom) / 2)}</span>
        <span>{format(bottom)}</span>
      </div>
      <div className="command-chart-plot">
        {data.map(({ label, value, previous }, index) => (
          <div
            key={label}
            className="command-chart-column"
            style={{ "--bar": index }}
          >
            <div
              className="command-chart-bars"
              tabIndex={0}
              aria-label={`${label}, ${format(value)}, previous period ${format(previous)}`}
            >
              <i style={barPosition(previous)} />
              <i style={barPosition(value)} />
              <span className="command-chart-tip" aria-hidden="true">
                {format(value)} / {format(previous)}
              </span>
            </div>
            <small>{label}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Gauge({ value, label }) {
  const ratio = Math.max(0, Math.min(100, value));
  return (
    <div
      className="command-gauge"
      role="img"
      aria-label={Math.round(value) + "% " + label}
    >
      <svg viewBox="0 0 240 140" aria-hidden="true">
        {Array.from({ length: 41 }, (_, index) => (
          <line
            key={index}
            x1="120"
            y1="19"
            x2="120"
            y2={index % 5 ? "31" : "37"}
            transform={`rotate(${index * 4.5 - 90} 120 120)`}
            data-filled={index * 2.5 <= ratio}
          />
        ))}
        <line
          className="command-gauge-hand"
          x1="120"
          y1="47"
          x2="120"
          y2="120"
          style={{ "--angle": ratio * 1.8 - 90 + "deg" }}
        />
        <circle cx="120" cy="120" r="4" />
      </svg>
      <strong>
        {Math.round(value)}
        <small>%</small>
      </strong>
      <p>{label}</p>
    </div>
  );
}
