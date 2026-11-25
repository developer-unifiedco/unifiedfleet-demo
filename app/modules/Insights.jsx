import { useState } from "react";
import {
  BarChart3,
  Download,
  MessageCircle,
  Send,
  Settings2,
  Wallet,
} from "lucide-react";
import {
  Action,
  Dropdown,
  Empty,
  Field,
  optionRows,
  PageHead,
  Panel,
  Record,
  Records,
  Summary,
  useForm,
} from "../components/AdminUI";
import { money } from "../demo";
import {
  balance,
  byId,
  cashForRoute,
  csv,
  customerName,
  dateLabel,
  idFor,
  paymentMethods,
  report,
  routeName,
  sum,
} from "../workspace";

const rangeStart = (date, days) => {
  const start = new Date(date + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - days);
  return start.toISOString().slice(0, 10);
};
const receiptRoute = (db, row) =>
  row.routeId ?? byId(db.invoices, row.invoiceId)?.routeId;

export function Analytics({ db }) {
  const [period, setPeriod] = useState("Business date");
  const [route, setRoute] = useState("All routes");
  const date = db.settings.date,
    start = rangeStart(date, 6);
  const filter = (row) =>
    (period === "All dates" ||
      (row.date <= date &&
        row.date >= (period === "Last 7 days" ? start : date))) &&
    (route === "All routes" || receiptRoute(db, row) === route);
  const totals = report(db, filter);
  const receipts = db.receipts.filter(filter);
  const rows = db.routes
    .filter((r) => route === "All routes" || route === r.id)
    .map((r) => ({
      id: r.id,
      name: r.name,
      van: r.van,
      ...report(db, (row) => filter(row) && receiptRoute(db, row) === r.id),
    }))
    .filter((row) => row.count > 0 || row.collected > 0 || row.sales !== 0);
  return (
    <>
      <PageHead
        title="Analytics & reports"
        description="Break down net sales, receipts and unpaid balances by business date and route."
        action={
          <Action
            icon={Download}
            onClick={() =>
              csv(
                "unifiedfleet-route-report",
                [
                  "Period",
                  "Route",
                  "Van",
                  "Invoices",
                  "Net sales",
                  "Collected",
                  "Outstanding",
                ],
                rows.map((row) => [
                  period,
                  row.name,
                  row.van,
                  row.count,
                  row.sales,
                  row.collected,
                  row.outstanding,
                ]),
              )
            }
          >
            Export report
          </Action>
        }
      />
      <div className="admin-inline-controls">
        <Dropdown
          label="Report period"
          options={["Business date", "Last 7 days", "All dates"]}
          value={period}
          onChange={setPeriod}
        />
        <Dropdown
          label="Report route"
          options={[
            "All routes",
            ...optionRows(db.routes, (row) => row.name + " · " + row.id),
          ]}
          value={route}
          onChange={setRoute}
        />
      </div>
      <Summary
        items={[
          ["Net sales", money(totals.sales)],
          ["Receipts", money(totals.collected)],
          ["Outstanding", money(totals.outstanding)],
          ["Invoices", totals.count],
        ]}
      />
      <div className="admin-report-grid">
        <Panel title="Route contribution" icon={BarChart3} note={period}>
          {rows.length ? (
            <div className="bar-ledger">
              {rows.map((row) => (
                <div key={row.id}>
                  <div>
                    <strong>{row.name}</strong>
                    <span>{money(row.sales)}</span>
                  </div>
                  <span className="bar-track">
                    <i
                      style={{
                        "--share":
                          Math.max(0, row.sales) /
                          Math.max(1, ...rows.map((item) => item.sales)),
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="No sales in this period"
              description="Change the date range or route filter."
            />
          )}
        </Panel>
        <Panel title="Payment mix" icon={Wallet} note={period}>
          <div className="bar-ledger">
            {paymentMethods.map((method) => {
              const amount = sum(
                receipts.filter((receipt) => receipt.method === method),
                (receipt) => receipt.amount,
              );
              return (
                <div key={method}>
                  <div>
                    <strong>{method}</strong>
                    <span>{money(amount)}</span>
                  </div>
                  <span className="bar-track">
                    <i
                      style={{
                        "--share": amount / Math.max(1, totals.collected),
                      }}
                    />
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <Records
        title="Route performance"
        icon={BarChart3}
        rows={rows}
        columns={[
          [
            "Route",
            (row) => <Record title={row.name} detail={"Van " + row.van} />,
          ],
          ["Invoices", (row) => row.count],
          ["Net sales", (row) => money(row.sales)],
          ["Collected", (row) => money(row.collected)],
          ["Outstanding", (row) => money(row.outstanding)],
        ]}
      />
    </>
  );
}

const questions = [
  "How are today's sales?",
  "Which vans still need settlement?",
  "Which customers have overdue credit?",
  "What is low in the warehouse?",
];
function answer(db, question) {
  const query = question.toLowerCase();
  const today = report(db, (row) => row.date === db.settings.date);
  if (/settle|cash variance|cash difference|short/.test(query)) {
    const rows = db.settlements.filter((row) => row.status !== "Closed");
    return rows.length
      ? rows
          .map((row) => {
            const expected = cashForRoute(db, row.routeId),
              difference =
                row.countedCash === undefined
                  ? null
                  : row.countedCash - expected;
            return (
              "Van " +
              row.van +
              " · " +
              routeName(db, row.routeId) +
              ": " +
              (difference === null
                ? "handover pending"
                : difference < 0
                  ? money(-difference) + " cash short"
                  : difference > 0
                    ? money(difference) + " cash over"
                    : "cash matched")
            );
          })
          .join("\n")
      : "Every route settlement is closed.";
  }
  if (/overdue|credit|debt|receivab/.test(query)) {
    const rows = db.invoices.filter(
      (row) => row.due < db.settings.date && balance(db, row) > 0,
    );
    return rows.length
      ? rows
          .map(
            (row) =>
              customerName(db, row.customerId) +
              " owes " +
              money(balance(db, row)) +
              " on " +
              row.id +
              ".",
          )
          .join("\n")
      : "No invoices are overdue as of " +
          dateLabel(db.settings.date) +
          ". Total outstanding credit is " +
          money(report(db).outstanding) +
          ".";
  }
  if (/stock|warehouse|inventory|low/.test(query)) {
    const low = db.lots.filter((lot) => lot.quantity <= 25);
    return low.length
      ? low
          .map(
            (lot) =>
              byId(db.products, lot.productId)?.name +
              " · " +
              lot.batch +
              ": " +
              lot.quantity +
              " units.",
          )
          .join("\n")
      : "All warehouse batches have more than 25 units.";
  }
  if (/sales?|collect|receipts?|brief|invoice/.test(query))
    return (
      dateLabel(db.settings.date) +
      "\nNet sales " +
      money(today.sales) +
      " · " +
      today.count +
      " invoices\nCollections " +
      money(today.collected) +
      "\nOutstanding on today’s invoices " +
      money(today.outstanding)
    );
  return "Try asking about sales, collections, open settlements, overdue credit or low warehouse stock.";
}

export function WhatsApp({ db, commit }) {
  const [question, setQuestion] = useState("");
  const settings = db.whatsapp;
  const form = useForm(settings, (values) => {
    if (!/^\+?[\d\s-]{8,19}$/.test(values.phone.trim()))
      throw new Error("Enter a phone number with country code.");
    if (!values.time) throw new Error("Choose a daily brief time.");
    commit(
      {
        ...db,
        whatsapp: {
          ...settings,
          ...values,
          messages: settings.messages,
          phone: values.phone.trim(),
        },
      },
      "Reporting preferences saved.",
    );
  });
  function preview(text, brief = false) {
    if (!text.trim()) return;
    const messages = [
      ...settings.messages,
      {
        id: idFor(settings.messages, "MSG-"),
        question: brief ? "Evening brief" : text.trim(),
        answer: answer(db, text),
      },
    ];
    commit(
      { ...db, whatsapp: { ...settings, messages } },
      brief ? "Sample brief generated." : undefined,
    );
    setQuestion("");
  }
  return (
    <>
      <PageHead
        title="WhatsApp reporting"
        description="Preview the Super Admin’s scheduled brief and answers based on current demo records."
      />
      <div className="admin-report-grid whatsapp-grid">
        <Panel
          title="Conversation preview"
          icon={MessageCircle}
          extra={<span className="admin-count">Simulation</span>}
        >
          <div className="chat-content" aria-live="polite">
            {settings.messages.length ? (
              settings.messages.map((row) => (
                <div className="chat-turn" key={row.id}>
                  <p className="chat-question">{row.question}</p>
                  <p className="chat-answer">{row.answer}</p>
                </div>
              ))
            ) : (
              <Empty
                title="Ask about your operations"
                description="Choose a question below or enter your own."
                icon={MessageCircle}
              />
            )}
          </div>
          <div className="quick-questions">
            {questions.map((text) => (
              <Action key={text} onClick={() => preview(text)}>
                {text}
              </Action>
            ))}
          </div>
          <form
            className="chat-composer"
            onSubmit={(event) => {
              event.preventDefault();
              preview(question);
            }}
          >
            <Field
              label="Your question"
              placeholder="Ask about sales, settlements or stock…"
              value={question}
              onChange={setQuestion}
            />
            <Action
              icon={Send}
              type="submit"
              tone="primary"
              disabled={!question.trim()}
            >
              Ask
            </Action>
          </form>
        </Panel>
        <Panel
          title="Report preferences"
          icon={Settings2}
          note="Preview delivery settings for the demo."
        >
          <form
            className="admin-padding admin-settings-form"
            onSubmit={(event) => {
              event.preventDefault();
              form.submit();
            }}
          >
            <Field
              label="Recipient number"
              type="tel"
              {...form.field("phone")}
            />
            <Field
              label="Brief time (IST)"
              type="time"
              {...form.field("time")}
            />
            <label className="setting-toggle">
              <span>
                <strong>Daily brief</strong>
                <small>Daily sales and receipts summary</small>
              </span>
              <input
                className="toggle"
                type="checkbox"
                checked={form.values.enabled}
                onChange={(event) =>
                  form.field("enabled").onChange(event.target.checked)
                }
              />
            </label>
            <label className="setting-toggle">
              <span>
                <strong>Exception alerts</strong>
                <small>Cash differences and pending handovers</small>
              </span>
              <input
                className="toggle"
                type="checkbox"
                checked={form.values.alerts}
                onChange={(event) =>
                  form.field("alerts").onChange(event.target.checked)
                }
              />
            </label>
            {form.error && (
              <p role="alert" className="admin-error">
                {form.error}
              </p>
            )}
            <div className="admin-inline-controls">
              <Action type="submit" tone="primary">
                Save preferences
              </Action>
              <Action onClick={() => preview("daily brief", true)}>
                Preview brief
              </Action>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}
