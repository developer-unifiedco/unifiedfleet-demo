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
  PageHead,
  Record,
  Status,
  useForm,
} from "../components/AdminUI";
import { money } from "../demo";
import { initials } from "../components/CommandShell";
import { BoardToolbar, DispatchBoard } from "../components/DispatchBoard";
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
import { addStop, repeatOrder, submitHandover, updateVisit } from "./fieldDay";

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

const stopStages = [
  { label: "Planned", detail: "Waiting for a visit", color: "#a06ae6" },
  { label: "Checked in", detail: "The visit is underway", color: "#e57a2a" },
  {
    label: "Completed",
    detail: "Visits finished on this route",
    color: "#c6f24e",
  },
  { label: "Missed", detail: "Visits closed with a reason", color: "#c84a8f" },
];

export function StopView({ db, route, openVisit, add, commit }) {
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState(true);
  const [error, setError] = useState("");
  const working = route.status === "On route";
  const visits = route.visits
    .map((visit) => ({
      ...visit,
      customer: byId(db.customers, visit.customerId),
    }))
    .filter((visit) =>
      [visit.customer?.name, visit.customer?.area, visit.outcome]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );

  function canMove(visit, status) {
    return (
      working &&
      ((visit.outcome === "Planned" && status === "Checked in") ||
        (visit.outcome === "Checked in" && status === "Completed"))
    );
  }
  function move(row, status) {
    const visit = byId(route.visits, row.id);
    if (!visit || !canMove(visit, status)) return;
    if (status === "Completed") {
      openVisit(visit.id);
      return;
    }
    try {
      setError("");
      commit(updateVisit(db, route, visit, status), "Check-in recorded.");
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <>
      <PageHead
        title="Customer stops"
        description={route.name + " · Van " + route.van}
        action={
          working && (
            <Action tone="primary" icon={Plus} onClick={add}>
              Add stop
            </Action>
          )
        }
      />
      <BoardToolbar
        query={query}
        onQueryChange={setQuery}
        board={board}
        onViewChange={setBoard}
        label="Find a customer stop"
      />
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {board ? (
        <DispatchBoard
          columns={stopStages}
          rows={visits}
          stage={(visit) => visit.outcome}
          canMove={canMove}
          move={move}
          render={(visit) => {
            const name =
              visit.customer?.name ?? customerName(db, visit.customerId);
            const next =
              visit.outcome === "Planned" ? "Checked in" : "Completed";
            return (
              <>
                <div className="dispatch-record-meta">
                  <span>{visit.id}</span>
                </div>
                <button
                  type="button"
                  className="dispatch-record-main"
                  aria-label={"Open visit to " + name}
                  onClick={() => openVisit(visit.id)}
                >
                  <span className="command-avatar" aria-hidden="true">
                    {initials(name)}
                  </span>
                  <span>
                    <strong>{name}</strong>
                    <small>{visit.customer?.area}</small>
                  </span>
                </button>
                {visit.note && <small>{visit.note}</small>}
                {canMove(visit, next) && (
                  <button
                    type="button"
                    className="command-control command-small"
                    onClick={() => move(visit, next)}
                  >
                    {next === "Checked in" ? "Check in" : "Review visit"}
                  </button>
                )}
              </>
            );
          }}
        />
      ) : (
        <Panel title="Route list" icon={MapPin}>
          {query && !visits.length ? (
            <Empty
              title="No stops match your search"
              description="Try a different customer or area."
            />
          ) : (
            <VisitList db={db} visits={visits} open={openVisit} />
          )}
        </Panel>
      )}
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
          searchable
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
      variant="sheet"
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

export function HandoverForm({ db, route, commit, close }) {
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

export function CloseView({ db, route, openHandover }) {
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
                onClick={openHandover}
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
