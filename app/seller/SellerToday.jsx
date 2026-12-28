import {
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MapPin,
  PackageCheck,
  PackageOpen,
  Phone,
  Plus,
  ReceiptText,
  RotateCcw,
  Truck,
} from "lucide-react";
import { Action, Status } from "../components/AdminUI";
import { money } from "../demo";
import {
  activeLoads,
  balance,
  byId,
  cashForRoute,
  customerName,
  dateLabel,
  isSettled,
  productName,
  report,
  sum,
  vanUnits,
} from "../workspace";
import { routeStartBlocker, startDay, updateVisit } from "./fieldDay";

function stopLabel(count) {
  return count === 1 ? "stop" : "stops";
}

function TodayPanel({ title, action, children }) {
  return (
    <section className="command-card seller-today-panel">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function TodayLink({ to, children }) {
  return (
    <a
      className="command-control command-small seller-today-link"
      href={"#" + to}
    >
      {children}
      <ArrowRight size={14} aria-hidden="true" />
    </a>
  );
}

function DaySteps({
  route,
  waiting,
  checkedIn,
  openCount,
  finalized,
  receiveNext,
}) {
  const planned = route.status === "Planned";
  const visiting = route.status === "On route" && openCount > 0;
  const step = finalized ? null : planned ? 0 : visiting ? 1 : 2;
  const steps = [
    {
      title: "Van prep",
      to: "stock",
      detail: waiting
        ? waiting + (waiting === 1 ? " load to receive" : " loads to receive")
        : planned
          ? "Ready to review"
          : "Route started",
      icon: Truck,
    },
    {
      title: "Shop visits",
      to: "stops",
      detail: openCount
        ? `${openCount} ${stopLabel(openCount)} left`
        : finalized
          ? "Route finished"
          : "No open visits",
      icon: MapPin,
    },
    {
      title: "Handover",
      to: "close",
      detail: finalized
        ? "Counts recorded"
        : checkedIn
          ? "Visit in progress"
          : "Cash & stock",
      icon: ClipboardCheck,
    },
  ];
  return (
    <ol className="seller-day-steps" aria-label="Route stages">
      {steps.map(({ title, detail, to, icon: Icon }, index) => {
        const done = finalized || (index < step && (index !== 0 || !waiting));
        const Mark = done ? Check : Icon;
        const content = (
          <>
            <span className="seller-day-step-icon">
              <Mark size={17} aria-hidden="true" />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <ArrowRight
              className="seller-day-step-arrow"
              size={15}
              aria-hidden="true"
            />
          </>
        );
        return (
          <li
            key={title}
            aria-current={index === step ? "step" : undefined}
            data-done={done || undefined}
          >
            {to === "stock" && receiveNext ? (
              <button
                type="button"
                className="seller-day-step"
                aria-label="Receive next stock load"
                onClick={receiveNext}
              >
                {content}
              </button>
            ) : (
              <a className="seller-day-step" href={"#" + to}>
                {content}
              </a>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function NextAction({
  state,
  title,
  description,
  icon: Icon,
  action,
  children,
}) {
  return (
    <section className="command-card seller-next-action" data-state={state}>
      <div className="seller-next-content">
        <span className="seller-next-mark">
          <Icon size={23} aria-hidden="true" />
        </span>
        <div>
          <h2 id="seller-next-task" tabIndex={-1}>
            {title}
          </h2>
          <p>{description}</p>
          {children}
        </div>
      </div>
      {action && <div className="seller-next-buttons">{action}</div>}
    </section>
  );
}

function ShopWork({
  db,
  route,
  visit,
  draftForVisit,
  canSell,
  account,
  run,
  checkout,
  openVisit,
  resume,
  payment,
}) {
  const customer = byId(db.customers, visit.customerId);
  const name = customerName(db, visit.customerId);
  const checkedIn = visit.outcome === "Checked in";
  const phone = String(customer?.phone ?? "").replace(/[^+\d]/g, "");
  const canInvoice = canSell && customer?.status === "Active";
  function record(outcome, message, event) {
    const saved = run(() => updateVisit(db, route, visit, outcome), message);
    if (saved && event.detail === 0) focusNextTask();
  }

  return (
    <NextAction
      state="visit"
      title={checkedIn ? name : "Next stop · " + name}
      description={
        checkedIn
          ? "Record the sale or payment, then complete the visit."
          : "Check in when you reach the shop."
      }
      icon={MapPin}
      action={
        <>
          {checkedIn ? (
            <>
              {draftForVisit ? (
                <Action tone="primary" icon={ReceiptText} onClick={resume}>
                  Resume invoice
                </Action>
              ) : (
                canInvoice && (
                  <Action
                    tone="primary"
                    icon={ReceiptText}
                    onClick={() => checkout(visit.customerId)}
                  >
                    New invoice
                  </Action>
                )
              )}
              {account && (
                <Action
                  icon={Banknote}
                  onClick={() => payment(account.invoice.id, visit.customerId)}
                >
                  Collect payment
                </Action>
              )}
              <Action
                tone={canInvoice || draftForVisit ? "neutral" : "primary"}
                icon={CheckCircle2}
                onClick={(event) =>
                  record("Completed", "Visit completed.", event)
                }
              >
                Complete visit
              </Action>
            </>
          ) : (
            <Action
              tone="primary"
              icon={MapPin}
              onClick={(event) =>
                record("Checked in", "Check-in recorded.", event)
              }
            >
              Check in
            </Action>
          )}
          <Action onClick={() => openVisit(visit.id)}>Visit details</Action>
        </>
      }
    >
      <div className="seller-next-meta">
        {customer?.area && <span>{customer.area}</span>}
        {account && <span>{money(account.total)} outstanding</span>}
        {phone && (
          <a href={"tel:" + phone}>
            <Phone size={14} aria-hidden="true" />
            Call shop
          </a>
        )}
      </div>
    </NextAction>
  );
}

function focusNextTask() {
  requestAnimationFrame(() => {
    document.getElementById("seller-next-task")?.focus({ preventScroll: true });
  });
}

function getCollectionAccounts(db, route) {
  const eligible = new Set(
    route.visits
      .filter((visit) => visit.outcome !== "Missed")
      .map((visit) => visit.customerId),
  );
  const accounts = new Map();
  for (const invoice of db.invoices) {
    if (!eligible.has(invoice.customerId)) continue;
    const amount = balance(db, invoice);
    if (!amount) continue;
    const account = accounts.get(invoice.customerId);
    if (!account) {
      accounts.set(invoice.customerId, { invoice, total: amount });
      continue;
    }
    account.total += amount;
    if (
      invoice.due &&
      (!account.invoice.due || invoice.due < account.invoice.due)
    ) {
      account.invoice = invoice;
    }
  }
  return [...accounts.values()].sort((first, second) =>
    (first.invoice.due || "9999").localeCompare(second.invoice.due || "9999"),
  );
}

export default function SellerToday({
  db,
  route,
  draft,
  openVisit,
  add,
  checkout,
  resume,
  payment,
  receive,
  damage,
  creditReturn,
  openHandover,
  run,
}) {
  const pending = activeLoads(db, route.van);
  const settlement = db.settlements.find((item) => item.routeId === route.id);
  const closed = isSettled(db, route.id);
  const submitted = settlement?.sellerSubmission;
  const finalized = closed || Boolean(submitted);
  const working = route.status === "On route" && !finalized;
  const planned = route.status === "Planned";
  const openVisits = route.visits.filter((visit) =>
    ["Planned", "Checked in"].includes(visit.outcome),
  );
  const checkedIn = openVisits.find((visit) => visit.outcome === "Checked in");
  const next = checkedIn ?? openVisits[0];
  const later = openVisits.filter((visit) => visit.id !== next?.id);
  const draftCustomer = draft?.values?.customerId;
  const draftForNext = Boolean(draft && draftCustomer === next?.customerId);
  const stock = db.stock.filter(
    (row) => row.van === route.van && row.quantity > 0,
  );
  const sellable = sum(
    stock.filter(
      (row) => byId(db.products, row.productId)?.status === "Active",
    ),
    (row) => row.quantity,
  );
  const accounts = working ? getCollectionAccounts(db, route) : [];
  const collectionTotal = sum(accounts, (account) => account.total);
  const canInvoice =
    working &&
    sellable > 0 &&
    route.visits.some(
      (visit) =>
        visit.outcome !== "Missed" &&
        byId(db.customers, visit.customerId)?.status === "Active",
    );
  const canReturn =
    working &&
    db.invoices.some((row) =>
      route.visits.some(
        (visit) =>
          visit.customerId === row.customerId && visit.outcome !== "Missed",
      ),
    );
  const totals = report(db, (row) => row.routeId === route.id);
  const currentCash = cashForRoute(db, route.id);
  const cashExpected = submitted?.expectedCash ?? currentCash;
  const unitsExpected = submitted
    ? sum(submitted.stock, (row) => row.expected)
    : vanUnits(db, route.van);
  const seller = byId(db.people, route.sellerId);
  const canHandover = !planned && !pending.length && !finalized;
  const blocker = planned ? routeStartBlocker(db, route) : null;
  const remainingText = `${openVisits.length} ${stopLabel(openVisits.length)} still open`;
  const resumeNext =
    working && draft && !checkedIn && (sellable > 0 || !pending.length);
  const shopNext =
    working &&
    next &&
    !resumeNext &&
    (checkedIn || sellable > 0 || !pending.length);
  function startRoute(event) {
    const saved = run(() => startDay(db, route), "Route started.");
    if (saved && event.detail === 0) focusNextTask();
  }

  const loadTask = pending.length > 0 && (
    <NextAction
      state="load"
      title={
        pending.length === 1
          ? "Receive the van load"
          : `Receive ${pending.length} van loads`
      }
      description={
        planned
          ? "Count the dispatched stock before starting the route."
          : "Count the dispatched stock to add it to van inventory."
      }
      icon={PackageOpen}
      action={
        <Action
          tone="primary"
          icon={PackageOpen}
          onClick={() => receive(pending[0].id)}
        >
          Receive load
        </Action>
      }
    >
      <div className="seller-next-meta">
        <span>
          {productName(db, pending[0].productId)} · {pending[0].dispatch} sent
        </span>
      </div>
    </NextAction>
  );

  let task;
  if (finalized) {
    task = (
      <NextAction
        state="done"
        title={closed ? "Settlement closed" : "Handover submitted"}
        description={
          closed
            ? "The office closed this route’s settlement."
            : "The office is reviewing your cash and stock counts."
        }
        icon={CheckCircle2}
        action={<TodayLink to="close">View handover</TodayLink>}
      />
    );
  } else if (planned) {
    task = loadTask || (
      <NextAction
        state={blocker ? "load" : "ready"}
        title={blocker ? "Route needs attention" : "Ready to start the route"}
        description={
          blocker ??
          `Van ${route.van} has ${sellable} sellable units. ${remainingText}.`
        }
        icon={Truck}
        action={
          !blocker && (
            <Action tone="primary" icon={Truck} onClick={startRoute}>
              Start route
            </Action>
          )
        }
      />
    );
  } else if (resumeNext) {
    task = (
      <NextAction
        state="visit"
        title="Resume your invoice"
        description={
          draftCustomer
            ? customerName(db, draftCustomer)
            : "Choose a customer to finish this sale."
        }
        icon={ReceiptText}
        action={
          <>
            <Action tone="primary" icon={ReceiptText} onClick={resume}>
              Resume invoice
            </Action>
            {next && (
              <Action onClick={() => openVisit(next.id)}>Open next stop</Action>
            )}
          </>
        }
      />
    );
  } else if (shopNext) {
    task = (
      <ShopWork
        {...{
          db,
          route,
          visit: next,
          draftForVisit: draftForNext,
          canSell: sellable > 0,
          account: accounts.find(
            ({ invoice }) => invoice.customerId === next.customerId,
          ),
          run,
          checkout,
          openVisit,
          resume,
          payment,
        }}
      />
    );
  } else {
    task = loadTask || (
      <NextAction
        state="ready"
        title="Count cash and stock"
        description={
          openVisits.length
            ? `${remainingText}. Review them before submitting, or record why they were missed in the handover.`
            : "Compare your physical counts with the route ledger and send them to the office."
        }
        icon={ClipboardCheck}
        action={
          <Action tone="primary" icon={ClipboardCheck} onClick={openHandover}>
            Count & submit
          </Action>
        }
      >
        <div className="seller-next-meta">
          <span>{money(cashExpected)} cash expected</span>
          <span>{unitsExpected} units to count</span>
        </div>
      </NextAction>
    );
  }

  const queue = shopNext ? later : openVisits;

  return (
    <div className="seller-today">
      <header className="seller-today-header">
        <div>
          <h1>Today on route</h1>
          <p>
            {route.name} · Van {route.van} · {seller?.name} ·{" "}
            <time dateTime={route.date}>{dateLabel(route.date)}</time>
          </p>
        </div>
        <Status>
          {closed ? "Closed" : submitted ? "Submitted" : route.status}
        </Status>
      </header>
      <DaySteps
        receiveNext={
          !finalized && pending.length
            ? () => receive(pending[0].id)
            : undefined
        }
        {...{
          route,
          waiting: finalized ? 0 : pending.length,
          checkedIn,
          openCount: openVisits.length,
          finalized,
        }}
      />
      {task}

      {working && (
        <div
          className="seller-today-actions"
          role="group"
          aria-label="Route shortcuts"
        >
          {draft && !resumeNext && !draftForNext && (
            <Action icon={ReceiptText} onClick={resume}>
              Resume draft
            </Action>
          )}
          {canInvoice && (
            <Action icon={Plus} onClick={() => checkout()}>
              New invoice
            </Action>
          )}
          {accounts.length > 0 && (
            <Action icon={Banknote} onClick={() => payment()}>
              Record payment
            </Action>
          )}
          {canReturn && (
            <Action icon={RotateCcw} onClick={() => creditReturn()}>
              Record return
            </Action>
          )}
          {stock.length > 0 && (
            <Action icon={PackageCheck} onClick={damage}>
              Record damage
            </Action>
          )}
        </div>
      )}

      <div className="seller-today-grid">
        <div>
          <TodayPanel
            title="Route stops"
            action={<TodayLink to="stops">All stops</TodayLink>}
          >
            <div className="seller-today-panel-body">
              <div className="seller-queue-progress">
                <span>
                  <b>
                    {route.done} of {route.stops}
                  </b>{" "}
                  planned stops completed
                </span>
                <progress
                  max={Math.max(1, route.stops)}
                  value={Math.min(route.done, route.stops)}
                  aria-label="Planned route stops completed"
                />
              </div>
              {queue.length > 0 ? (
                <ol className="seller-today-rows">
                  {queue.map((visit) => (
                    <li key={visit.id}>
                      <button
                        type="button"
                        className="seller-queue-row"
                        onClick={() => openVisit(visit.id)}
                      >
                        <span className="seller-queue-icon">
                          <MapPin size={17} aria-hidden="true" />
                        </span>
                        <span>
                          <strong>{customerName(db, visit.customerId)}</strong>
                          <small>
                            {byId(db.customers, visit.customerId)?.area}
                          </small>
                        </span>
                        <Status>{visit.outcome}</Status>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="seller-today-note">
                  {next && working
                    ? "This is the last open stop."
                    : "No open stops on this route."}
                </p>
              )}
              {working && (
                <Action icon={Plus} onClick={add}>
                  Add stop
                </Action>
              )}
            </div>
          </TodayPanel>

          <TodayPanel
            title="Payments to collect"
            action={<TodayLink to="sell">Sales & payments</TodayLink>}
          >
            <div className="seller-today-panel-body">
              {accounts.length ? (
                <>
                  <p className="seller-today-note">
                    <strong>{money(collectionTotal)}</strong> across{" "}
                    {accounts.length} {accounts.length === 1 ? "shop" : "shops"}{" "}
                    on this route.
                  </p>
                  <ul className="seller-today-rows">
                    {accounts.map(({ invoice, total }) => (
                      <li className="seller-task-row" key={invoice.customerId}>
                        <div>
                          <strong>
                            {customerName(db, invoice.customerId)}
                          </strong>
                          <small>
                            {invoice.due && invoice.due < route.date
                              ? "Overdue · "
                              : ""}
                            {money(total)} outstanding
                          </small>
                        </div>
                        <Action
                          icon={Banknote}
                          onClick={() =>
                            payment(invoice.id, invoice.customerId)
                          }
                          aria-label={
                            "Collect payment from " +
                            customerName(db, invoice.customerId)
                          }
                        >
                          Collect
                        </Action>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="seller-today-note">
                  {working
                    ? "No outstanding invoices for shops on this route."
                    : "Payment collection is available while the route is open."}
                </p>
              )}
            </div>
          </TodayPanel>
        </div>
        <div>
          <TodayPanel
            title="Van stock"
            action={<TodayLink to="stock">Inventory</TodayLink>}
          >
            <div className="seller-today-panel-body">
              <p className="seller-today-note">
                <strong>{sellable} sellable units</strong> on Van {route.van}.
              </p>
              {!finalized && pending.length > 0 && (
                <ul className="seller-today-rows">
                  {pending.map((load) => (
                    <li className="seller-task-row" key={load.id}>
                      <div>
                        <strong>{productName(db, load.productId)}</strong>
                        <small>{load.dispatch} sent · Awaiting receipt</small>
                      </div>
                      <Action
                        icon={PackageOpen}
                        onClick={() => receive(load.id)}
                        aria-label={
                          "Receive " +
                          productName(db, load.productId) +
                          " load " +
                          load.id
                        }
                      >
                        Receive
                      </Action>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </TodayPanel>

          <TodayPanel
            title="Route handover"
            action={<TodayLink to="close">Review handover</TodayLink>}
          >
            <div className="seller-today-panel-body">
              <dl className="seller-today-totals">
                <div>
                  <dt>Cash expected</dt>
                  <dd>{money(cashExpected)}</dd>
                </div>
                <div>
                  <dt>Units to count</dt>
                  <dd>{unitsExpected}</dd>
                </div>
                <div>
                  <dt>Open visits</dt>
                  <dd>{openVisits.length}</dd>
                </div>
              </dl>
              {!finalized && draft && (
                <p className="seller-today-note">
                  <ReceiptText size={15} aria-hidden="true" />
                  Review the saved invoice before closing the day.
                </p>
              )}
              {!finalized && pending.length > 0 && (
                <p className="seller-today-note">
                  <Clock3 size={15} aria-hidden="true" />
                  Receive pending loads before submitting.
                </p>
              )}
              {canHandover && (next || draft) && (
                <Action icon={ClipboardCheck} onClick={openHandover}>
                  Count & submit
                </Action>
              )}
            </div>
          </TodayPanel>
        </div>
      </div>

      <dl
        className="seller-today-totals seller-today-ledger"
        aria-label="Route ledger"
      >
        <div>
          <dt>Net sales</dt>
          <dd>{money(totals.sales)}</dd>
        </div>
        <div>
          <dt>Invoices issued</dt>
          <dd>{totals.count}</dd>
        </div>
        <div>
          <dt>Total collected</dt>
          <dd>{money(totals.collected)}</dd>
        </div>
        <div>
          <dt>Route invoice balance</dt>
          <dd>{money(totals.outstanding)}</dd>
        </div>
      </dl>
    </div>
  );
}
