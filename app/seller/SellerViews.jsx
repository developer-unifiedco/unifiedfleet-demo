import { useState } from "react";
import {
  Banknote,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  PackageOpen,
  Plus,
  ReceiptText,
  RotateCcw,
  Truck,
} from "lucide-react";
import {
  Action,
  Details,
  Empty,
  Field,
  Form,
  Modal,
  optionRows,
  Panel,
  Record,
  Status,
  useForm,
} from "../components/AdminUI";
import { money } from "../demo";
import {
  activeLoads,
  balance,
  byId,
  cashForRoute,
  customerDebt,
  customerName,
  dateLabel,
  invoiceStatus,
  productName,
  report,
  sum,
  vanUnits,
} from "../workspace";
import {
  addStop,
  repeatOrder,
  startDay,
  submitHandover,
  updateVisit,
} from "./fieldDay";

const cadence = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function VisitStatus({ value }) {
  return <Status>{value}</Status>;
}

function VisitList({ db, visits, open }) {
  if (!visits.length)
    return (
      <Empty
        title="No customer stops scheduled"
        description="Add a shop from the Stops tab when the route is active."
        icon={MapPin}
      />
    );
  return (
    <div className="seller-stop-list">
      {visits.map((visit, index) => {
        const customer = byId(db.customers, visit.customerId);
        return (
          <button
            className="seller-stop-row"
            type="button"
            key={visit.id}
            onClick={() => open(visit.id)}
            aria-label={"Open visit to " + customerName(db, visit.customerId)}
          >
            <span
              className="seller-stop-index"
              data-completed={visit.outcome === "Completed"}
            >
              {visit.outcome === "Completed" ? (
                <CheckCircle2 size={20} />
              ) : (
                String(index + 1).padStart(2, "0")
              )}
            </span>
            <Record
              title={customerName(db, visit.customerId)}
              detail={customer?.area + (visit.extra ? " · Added on route" : "")}
            />
            <VisitStatus value={visit.outcome} />
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function Today({ db, route, go, openVisit, checkout, run }) {
  const totals = report(db, (row) => row.routeId === route.id);
  const waiting = activeLoads(db, route.van);
  const next =
    route.visits.find((visit) => visit.outcome === "Checked in") ??
    route.visits.find((visit) => visit.outcome === "Planned");
  const working = route.status === "On route";
  const seller = byId(db.people, route.sellerId);
  const pct = Math.min(
    100,
    Math.round((route.done / Math.max(route.stops, 1)) * 100),
  );
  return (
    <>
      <div className="seller-title">
        <p>
          <MapPin size={15} aria-hidden="true" /> {db.settings.depot}{" "}
          <span>·</span> {dateLabel(route.date)}
        </p>
        <h1>Today on route</h1>
        <span>
          {seller?.name} <span className="seller-dot" /> Van {route.van}
        </span>
      </div>
      <div className="seller-overview-grid">
        <section className="seller-route-ticket">
          <div className="seller-ticket-top">
            <div>
              <div className="seller-ticket-label">
                <Truck size={16} aria-hidden="true" /> Van {route.van}{" "}
                <span>·</span> {route.id}
              </div>
              <h2>{route.name}</h2>
            </div>
            <VisitStatus value={route.status} />
          </div>
          <div className="seller-route-progress">
            <div>
              <strong>
                {route.done} of {route.stops} stops
              </strong>
              <span>{pct}% complete</span>
            </div>
            <div className="seller-progress-rail">
              <progress
                className="progress"
                value={route.done}
                max={route.stops}
                aria-label="Route stops completed"
              />
            </div>
          </div>
          <div className="seller-ticket-next">
            <div>
              <small>
                {route.status === "Complete"
                  ? "Handover"
                  : next
                    ? "Next customer stop"
                    : "Schedule"}
              </small>
              <strong>
                {route.status === "Complete"
                  ? "Route completed"
                  : next
                    ? customerName(db, next.customerId)
                    : "No scheduled stops remaining"}
              </strong>
            </div>
            {route.status === "Planned" ? (
              <Action
                tone="primary"
                onClick={() =>
                  waiting.length
                    ? go("stock")
                    : run(() => startDay(db, route), "Route started.")
                }
              >
                {waiting.length ? "Review load" : "Start route"}
              </Action>
            ) : working && next ? (
              <Action
                tone="primary"
                icon={MapPin}
                onClick={() => openVisit(next.id)}
              >
                Open stop
              </Action>
            ) : (
              <Action tone="primary" onClick={() => go("close")}>
                View closeout
              </Action>
            )}
          </div>
        </section>
        <section className="seller-day-ledger panel">
          <div className="seller-ledger-head">
            <h2>Route at a glance</h2>
            <span>{byId(db.vans, route.van)?.registration}</span>
          </div>
          <div className="seller-ledger-row">
            <Banknote size={18} />
            <span>Sales</span>
            <strong>{money(totals.sales)}</strong>
          </div>
          <div className="seller-ledger-row">
            <ReceiptText size={18} />
            <span>Collected</span>
            <strong>{money(totals.collected)}</strong>
          </div>
          <div className="seller-ledger-row">
            <PackageCheck size={18} />
            <span>Stock on van</span>
            <strong>{vanUnits(db, route.van)} units</strong>
          </div>
          <Action
            icon={Plus}
            disabled={
              !working ||
              !route.visits.some(
                (visit) =>
                  visit.outcome !== "Missed" &&
                  byId(db.customers, visit.customerId)?.status === "Active",
              )
            }
            tone="primary"
            onClick={() => checkout(next?.customerId)}
          >
            New invoice
          </Action>
        </section>
      </div>
      {waiting.length > 0 && (
        <button
          className="seller-notice"
          type="button"
          onClick={() => go("stock")}
        >
          <PackageOpen size={21} />
          <span>
            <strong>
              {waiting.length} {waiting.length === 1 ? "load" : "loads"}{" "}
              awaiting receipt
            </strong>
            <small>Count the goods before adding them to sellable stock.</small>
          </span>
          <ChevronRight size={19} />
        </button>
      )}
      <Panel
        title="Today's stops"
        icon={MapPin}
        extra={<Action onClick={() => go("stops")}>Open route list</Action>}
      >
        <VisitList db={db} visits={route.visits} open={openVisit} />
      </Panel>
    </>
  );
}

export function StopView({ db, route, openVisit, add }) {
  const planned = route.visits.filter((row) =>
    ["Planned", "Checked in"].includes(row.outcome),
  ).length;
  return (
    <>
      <div className="seller-title seller-title-inline">
        <div>
          <p>
            {route.name} · Van {route.van}
          </p>
          <h1>Customer stops</h1>
          <span>
            {planned} {planned === 1 ? "shop" : "shops"} to visit
          </span>
        </div>
        {route.status === "On route" && (
          <Action tone="primary" icon={Plus} onClick={add}>
            Add stop
          </Action>
        )}
      </div>
      <Panel title="Route list" icon={MapPin}>
        <VisitList db={db} visits={route.visits} open={openVisit} />
      </Panel>
    </>
  );
}

export function AddStop({ db, route, commit, close }) {
  const form = useForm({ customerId: "" }, (values) => {
    if (commit(addStop(db, route, values.customerId), "Customer stop added."))
      close();
  });
  return (
    <Modal
      title="Add a customer stop"
      description="Choose an active customer that is not yet on today’s route."
      close={close}
    >
      <Form
        submit={form.submit}
        cancel={close}
        error={form.error}
        verb="Add stop"
      >
        <Field
          label="Customer"
          options={optionRows(
            db.customers.filter(
              (row) =>
                row.status === "Active" &&
                !route.visits.some((visit) => visit.customerId === row.id),
            ),
            (row) => row.name + " · " + row.area,
          )}
          {...form.field("customerId")}
        />
      </Form>
    </Modal>
  );
}

export function VisitDetail({
  db,
  route,
  visit,
  commit,
  close,
  checkout,
  payment,
  creditReturn,
}) {
  const customer = byId(db.customers, visit.customerId);
  const [error, setError] = useState("");
  const [missed, setMissed] = useState(false);
  const [note, setNote] = useState("");
  const working = route.status === "On route";
  const open = working && ["Planned", "Checked in"].includes(visit.outcome);
  const canSell =
    working && visit.outcome !== "Missed" && customer?.status === "Active";
  const suggestion = repeatOrder(db, visit.customerId, route.van);
  const outstanding = db.invoices.filter(
    (row) => row.customerId === visit.customerId && balance(db, row) > 0,
  );
  const newest = suggestion?.invoice;
  function record(outcome) {
    try {
      if (
        commit(
          updateVisit(db, route, visit, outcome, note),
          outcome === "Checked in" ? "Check-in recorded." : "Visit updated.",
        )
      ) {
        setMissed(false);
        setNote("");
        setError("");
      }
    } catch (error) {
      setError(error.message);
    }
  }
  return (
    <Modal
      title={customerName(db, visit.customerId)}
      description={customer?.area + " · " + route.name}
      close={close}
    >
      <div className="admin-form-body">
        <div className="seller-visit-intro">
          <VisitStatus value={visit.outcome} />
          {visit.checkedInAt && (
            <small>
              Checked in at {cadence.format(new Date(visit.checkedInAt))} IST
            </small>
          )}
        </div>
        <Details
          items={[
            ["Contact", customer?.contact],
            ["Phone", customer?.phone],
            ["Outstanding", money(customerDebt(db, visit.customerId))],
            [
              "Available credit",
              money(
                Math.max(
                  0,
                  (customer?.limit ?? 0) - customerDebt(db, visit.customerId),
                ),
              ),
            ],
            ...(visit.note ? [["Visit note", visit.note]] : []),
          ]}
        />
        {canSell && (
          <div className="seller-visit-actions">
            <Action
              tone="primary"
              icon={ReceiptText}
              onClick={() => checkout(visit.customerId)}
            >
              New invoice
            </Action>
            <Action
              icon={Banknote}
              disabled={!outstanding.length}
              onClick={() => payment(outstanding[0]?.id)}
            >
              Collect payment
            </Action>
            {newest && (
              <Action icon={RotateCcw} onClick={() => creditReturn(newest.id)}>
                Return item
              </Action>
            )}
          </div>
        )}
        {newest && (
          <div className="seller-last-order">
            <div>
              <h3>Last purchase</h3>
              <small>
                {newest.id} · {dateLabel(newest.date)}
              </small>
            </div>
            <strong>{money(newest.total)}</strong>
          </div>
        )}
        {missed && (
          <Field
            label="Reason for missed visit"
            value={note}
            onChange={setNote}
          />
        )}
        {error && (
          <p role="alert" className="admin-error">
            {error}
          </p>
        )}
      </div>
      {open && (
        <div className="admin-modal-actions">
          {missed ? (
            <>
              <Action
                onClick={() => {
                  setMissed(false);
                  setError("");
                }}
              >
                Back
              </Action>
              <Action tone="primary" onClick={() => record("Missed")}>
                Save missed visit
              </Action>
            </>
          ) : (
            <>
              <Action onClick={() => setMissed(true)}>Mark missed</Action>
              {visit.outcome === "Planned" ? (
                <Action
                  tone="primary"
                  icon={MapPin}
                  onClick={() => record("Checked in")}
                >
                  Check in
                </Action>
              ) : (
                <Action
                  tone="primary"
                  icon={CheckCircle2}
                  onClick={() => record("Completed")}
                >
                  Complete visit
                </Action>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export function StockView({ db, route, receive, damage }) {
  const [query, setQuery] = useState("");
  const balances = db.stock.filter(
    (row) => row.van === route.van && row.quantity > 0,
  );
  const handovers = db.loads.filter((row) => row.van === route.van);
  const waiting = activeLoads(db, route.van).length;
  const matches = balances.filter((row) => {
    const product = byId(db.products, row.productId);
    return (product?.name + " " + product?.sku)
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  return (
    <>
      <div className="seller-title seller-title-inline">
        <div>
          <p>
            Van {route.van} · {route.name}
          </p>
          <h1>Van stock</h1>
          <span>{vanUnits(db, route.van)} units on board</span>
        </div>
        <Action
          icon={RotateCcw}
          disabled={route.status !== "On route" || !balances.length}
          onClick={damage}
        >
          Record damage
        </Action>
      </div>
      <Panel
        title="Stock handovers"
        icon={PackageOpen}
        extra={<span className="admin-count">{waiting} awaiting receipt</span>}
      >
        {handovers.length ? (
          <div className="seller-record-list">
            {handovers.map((row) => (
              <div key={row.id}>
                <Record
                  title={productName(db, row.productId)}
                  detail={
                    row.id +
                    " · " +
                    dateLabel(row.date) +
                    " · " +
                    row.dispatch +
                    " sent" +
                    (row.received === undefined
                      ? ""
                      : " / " + row.received + " received")
                  }
                />
                {row.status === "In transit" && route.status !== "Complete" ? (
                  <Action tone="primary" onClick={() => receive(row.id)}>
                    Receive load
                  </Action>
                ) : (
                  <VisitStatus value={row.status} />
                )}
                {row.note && (
                  <small className="seller-row-note">{row.note}</small>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No loads dispatched"
            description="Stock handovers appear here after the office dispatches them."
            icon={PackageOpen}
          />
        )}
      </Panel>
      <Panel title="On-board inventory" icon={PackageCheck}>
        <div className="seller-panel-filter">
          <Field
            label="Find a product"
            placeholder="Search by name or SKU…"
            type="search"
            required={false}
            value={query}
            onChange={setQuery}
          />
        </div>
        {matches.length ? (
          <div className="seller-record-list">
            {matches.map((row) => {
              const product = byId(db.products, row.productId);
              return (
                <div key={row.productId}>
                  <Record
                    title={productName(db, row.productId)}
                    detail={product?.sku + " · " + product?.unit}
                  />
                  <span className="seller-quantity" data-low={row.quantity < 6}>
                    {row.quantity}{" "}
                    {product?.status === "Active" ? "sellable" : "held"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty
            title={query ? "No matching products" : "No stock on this van"}
            icon={PackageCheck}
          />
        )}
      </Panel>
    </>
  );
}

export function SellView({
  db,
  route,
  draft,
  checkout,
  resume,
  discard,
  payment,
  creditReturn,
  openInvoice,
}) {
  const invoices = db.invoices.filter((row) => row.routeId === route.id);
  const receipts = db.receipts.filter((row) => row.routeId === route.id);
  const returns = db.returns.filter((row) => row.routeId === route.id);
  const available = route.status === "On route";
  const relevant = new Set(
    route.visits
      .filter((row) => row.outcome !== "Missed")
      .map((row) => row.customerId),
  );
  const totals = report(db, (row) => row.routeId === route.id);
  const canCollect = db.invoices.some(
    (invoice) => relevant.has(invoice.customerId) && balance(db, invoice) > 0,
  );
  return (
    <>
      <div className="seller-title seller-title-inline">
        <div>
          <p>
            {route.name} · Van {route.van}
          </p>
          <h1>Sales & payments</h1>
          <span>
            {money(totals.sales)} net sales · {money(totals.collected)}{" "}
            collected
          </span>
        </div>
        <Action
          tone="primary"
          icon={Plus}
          disabled={
            !available ||
            !route.visits.some(
              (visit) =>
                visit.outcome !== "Missed" &&
                byId(db.customers, visit.customerId)?.status === "Active",
            )
          }
          onClick={() => checkout()}
        >
          New invoice
        </Action>
      </div>
      {draft && available && (
        <div className="seller-resume">
          <div>
            <strong>Saved invoice draft</strong>
            <small>
              {draft.values.customerId
                ? customerName(db, draft.values.customerId)
                : "Customer to be selected"}{" "}
              · {draft.lines.length}{" "}
              {draft.lines.length === 1 ? "line" : "lines"}
            </small>
          </div>
          <Action tone="primary" onClick={resume}>
            Resume draft
          </Action>
          <Action onClick={discard}>Discard</Action>
        </div>
      )}
      <div className="seller-sales-shortcuts">
        <Action
          icon={Banknote}
          disabled={!available || !canCollect}
          onClick={() => payment()}
        >
          Record payment
        </Action>
        <Action
          icon={RotateCcw}
          disabled={
            !available ||
            !db.invoices.some((invoice) => relevant.has(invoice.customerId))
          }
          onClick={() => creditReturn()}
        >
          Record return
        </Action>
      </div>
      <div className="seller-secondary-grid">
        <Panel title="Route invoices" icon={ReceiptText}>
          {invoices.length ? (
            <div className="seller-stop-list">
              {invoices.map((row) => (
                <button
                  type="button"
                  className="seller-stop-row seller-invoice-row"
                  onClick={() => openInvoice(row.id)}
                  key={row.id}
                  aria-label={"Open invoice " + row.id}
                >
                  <Record
                    title={customerName(db, row.customerId)}
                    detail={row.id}
                  />
                  <VisitStatus value={invoiceStatus(db, row)} />
                  <strong>{money(row.total)}</strong>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          ) : (
            <Empty title="No invoices issued" icon={ReceiptText} />
          )}
        </Panel>
        <div>
          <Panel title="Collections" icon={Banknote}>
            {receipts.length ? (
              <div className="seller-record-list">
                {receipts.map((row) => (
                  <div key={row.id}>
                    <Record
                      title={row.method}
                      detail={row.id + " · " + row.invoiceId}
                    />
                    <strong>{money(row.amount)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="No payments recorded" icon={Banknote} />
            )}
          </Panel>
          <Panel title="Returns & damages" icon={RotateCcw}>
            {returns.length ? (
              <div className="seller-record-list">
                {returns.map((row) => (
                  <div key={row.id}>
                    <Record
                      title={productName(db, row.productId)}
                      detail={row.quantity + " units · " + row.type}
                    />
                    <strong>
                      {row.credit
                        ? money(row.credit) + " credit"
                        : row.condition}
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="No returns or damage recorded" icon={RotateCcw} />
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function HandoverForm({ db, route, commit, close }) {
  const products = db.stock.filter(
    (row) => row.van === route.van && row.quantity > 0,
  );
  const openStops = route.visits.filter((visit) =>
    ["Planned", "Checked in"].includes(visit.outcome),
  );
  const expected = cashForRoute(db, route.id);
  const form = useForm({ cash: "", note: "", acknowledged: false });
  const cashEntered = form.values.cash !== "";
  const cashDifference = Number(form.values.cash) - expected;
  const stockDifferences = products.filter(
    (row) =>
      String(form.values[row.productId] ?? "") !== "" &&
      Number(form.values[row.productId]) !== row.quantity,
  );
  function save(values) {
    if (
      values.cash === "" ||
      products.some((row) => String(values[row.productId] ?? "").trim() === "")
    )
      throw new Error("Enter a counted amount for every line.");
    const stock = products.map((row) => ({
      id: row.productId,
      name: productName(db, row.productId),
      expected: row.quantity,
      counted: Number(values[row.productId]),
    }));
    if (
      commit(
        submitHandover(db, route, {
          cash: Number(values.cash),
          stock,
          note: values.note,
          acknowledged: values.acknowledged,
        }),
        "Handover submitted to the office.",
      )
    )
      close();
  }
  return (
    <Modal
      title="Submit route handover"
      description="Enter the cash and stock you physically counted. The office reviews exceptions and closes the settlement."
      close={close}
    >
      <Form
        submit={() => form.submit(save)}
        cancel={close}
        error={form.error}
        verb="Submit handover"
      >
        <div className="admin-field-grid">
          <Field
            label="Counted cash (₹)"
            hint={money(expected) + " cash expected"}
            type="number"
            min={0}
            step="1"
            {...form.field("cash")}
          />
          {products.map((row) => (
            <Field
              key={row.productId}
              label={productName(db, row.productId) + " counted units"}
              hint={row.quantity + " units expected"}
              type="number"
              min={0}
              step="1"
              {...form.field(row.productId)}
            />
          ))}
          <Field
            label="Handover note"
            hint="Required for variances or unresolved visits."
            required={false}
            {...form.field("note")}
          />
        </div>
        {(cashEntered || stockDifferences.length > 0) && (
          <div className="seller-count-review" role="status">
            {cashEntered && (
              <span>
                {cashDifference === 0
                  ? "Cash matches the route total"
                  : money(Math.abs(cashDifference)) +
                    (cashDifference < 0 ? " cash short" : " cash over")}
              </span>
            )}
            {stockDifferences.map((row) => {
              const diff = Number(form.values[row.productId]) - row.quantity;
              return (
                <span key={row.productId}>
                  {productName(db, row.productId)} · {Math.abs(diff)}{" "}
                  {diff < 0 ? "short" : "over"}
                </span>
              );
            })}
          </div>
        )}
        {!!openStops.length && (
          <label className="seller-handover-check">
            <input
              type="checkbox"
              className="checkbox"
              checked={form.values.acknowledged}
              onChange={(event) =>
                form.field("acknowledged").onChange(event.target.checked)
              }
            />{" "}
            Mark {openStops.length} unresolved{" "}
            {openStops.length === 1 ? "visit" : "visits"} as missed
          </label>
        )}
      </Form>
    </Modal>
  );
}

export function CloseView({ db, route, commit }) {
  const [confirm, setConfirm] = useState(false);
  const row = db.settlements.find((row) => row.routeId === route.id);
  const submitted = row?.sellerSubmission;
  const closed = row?.status === "Closed";
  const waiting = activeLoads(db, route.van).length;
  const working = route.status !== "Planned";
  const openVisits = route.visits.filter((visit) =>
    ["Planned", "Checked in"].includes(visit.outcome),
  ).length;
  const receipts = db.receipts.filter(
    (receipt) => receipt.routeId === route.id,
  );
  return (
    <>
      <div className="seller-title seller-title-inline">
        <div>
          <p>
            {route.name} · Van {route.van}
          </p>
          <h1>End-of-day handover</h1>
          <span>Count cash and stock before returning to the depot.</span>
        </div>
      </div>
      <div className="seller-secondary-grid">
        <Panel
          title="Reconciliation"
          icon={ClipboardCheck}
          extra={
            <VisitStatus
              value={closed ? "Closed" : submitted ? "Submitted" : "Open"}
            />
          }
        >
          <div className="seller-panel-body">
            <Details
              items={[
                [
                  "Cash expected",
                  money(submitted?.expectedCash ?? cashForRoute(db, route.id)),
                ],
                [
                  "Digital collected",
                  money(
                    sum(
                      receipts.filter((row) => row.method !== "Cash"),
                      (row) => row.amount,
                    ),
                  ),
                ],
                [
                  "Units expected",
                  submitted
                    ? sum(submitted.stock, (row) => row.expected)
                    : vanUnits(db, route.van),
                ],
                ["Unfinished visits", openVisits],
                ...(submitted
                  ? [
                      ["Cash counted", money(submitted.countedCash)],
                      ["Cash difference", money(submitted.cashVariance)],
                      ["Handover note", submitted.note || "—"],
                    ]
                  : []),
              ]}
            />
            {submitted && (
              <div className="seller-handover-status">
                <CheckCircle2 size={19} />
                <span>
                  {closed
                    ? "The office closed this settlement."
                    : "Handover submitted. The office is reviewing the counts."}
                </span>
              </div>
            )}
            {!submitted && !closed && (
              <Action
                tone="primary"
                icon={ClipboardCheck}
                disabled={!working || !!waiting}
                onClick={() => setConfirm(true)}
              >
                Count & submit
              </Action>
            )}
            {waiting > 0 && !submitted && (
              <p className="muted">
                Confirm the remaining van loads before submitting.
              </p>
            )}
            {!working && (
              <p className="muted">
                Start the route before you count the handover.
              </p>
            )}
          </div>
        </Panel>
        <Panel
          title={submitted ? "Submitted stock count" : "Expected stock on van"}
          icon={PackageCheck}
        >
          <div className="seller-record-list">
            {(submitted
              ? submitted.stock
              : db.stock.filter(
                  (row) => row.van === route.van && row.quantity > 0,
                )
            ).map((item) => (
              <div key={item.id ?? item.productId}>
                <strong>{item.name ?? productName(db, item.productId)}</strong>
                <span>
                  {submitted
                    ? item.counted + " / " + item.expected
                    : item.quantity + " units"}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      {confirm && !submitted && !closed && (
        <HandoverForm
          db={db}
          route={route}
          commit={commit}
          close={() => setConfirm(false)}
        />
      )}
    </>
  );
}

export function SellerEmpty() {
  return (
    <div className="seller-empty panel">
      <Empty
        title="No route assigned for this date"
        description="The office can plan a route and assign it to this seller for the current business date."
        icon={CalendarCheck}
      />
    </div>
  );
}
