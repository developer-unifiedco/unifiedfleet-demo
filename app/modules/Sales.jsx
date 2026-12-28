import { useState } from "react";
import {
  Barcode,
  Copy,
  Download,
  Sparkles,
  Plus,
  ReceiptText,
  RotateCcw,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  Action,
  Details,
  Field,
  Form,
  Modal,
  optionRows,
  PageHead,
  Record,
  Records,
  Status,
  Summary,
  useForm,
} from "../components/AdminUI";
import { money } from "../demo";
import { repeatOrder } from "../seller/fieldDay";
import {
  activeLoads,
  adjustVan,
  balance,
  byId,
  credited,
  csv,
  customerDebt,
  customerName,
  dateLabel,
  describeInvoice,
  idFor,
  invoiceStatus,
  isSettled,
  lineTotal,
  paid,
  paymentMethods,
  productName,
  routeName,
  stockOf,
  sum,
  vanUnits,
} from "../workspace";

const lineTemplate = (id) => ({ id, productId: "", qty: 1, discount: 0 });
const invoicesOutstanding = (db) =>
  db.invoices.filter((invoice) => balance(db, invoice) > 0);
const newDate = (date, days) => {
  const result = new Date(date + "T00:00:00Z");
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

export function InvoiceForm({
  db,
  commit,
  close,
  fieldRoute,
  customerId = "",
  draft,
  saveDraft,
  onIssued,
}) {
  const [lines, setLines] = useState(draft?.lines ?? [lineTemplate(1)]);
  const [sku, setSku] = useState("");
  const [skuFeedback, setSkuFeedback] = useState("");
  const form = useForm(
    draft?.values ?? {
      customerId,
      routeId: fieldRoute?.id ?? "",
      method: fieldRoute ? "Cash" : "Credit",
      amount: "",
    },
  );
  const routes = db.routes.filter(
    (row) =>
      row.status === "On route" &&
      row.date === db.settings.date &&
      !isSettled(db, row.id),
  );
  const route = byId(routes, form.values.routeId);
  const customers = db.customers.filter(
    (row) =>
      row.status === "Active" &&
      (!fieldRoute ||
        fieldRoute.visits.some(
          (visit) => visit.customerId === row.id && visit.outcome !== "Missed",
        )),
  );
  const customer = byId(customers, form.values.customerId);
  const suggestion =
    fieldRoute && customer ? repeatOrder(db, customer.id, route?.van) : null;
  const creditAvailable = customer
    ? Math.max(0, customer.limit - customerDebt(db, customer.id))
    : 0;
  const products = db.products.filter(
    (row) => row.status === "Active" && stockOf(db, route?.van, row.id) > 0,
  );
  const total = sum(lines, (line) =>
    lineTotal({ ...line, price: byId(products, line.productId)?.price ?? 0 }),
  );
  function updateLine(id, key, value) {
    setLines((rows) =>
      rows.map((line) => (line.id === id ? { ...line, [key]: value } : line)),
    );
  }
  function addSku() {
    const product = products.find(
      (row) => row.sku.toLowerCase() === sku.trim().toLowerCase(),
    );
    if (!product) {
      setSkuFeedback("No sellable product on this van matches that SKU.");
      return;
    }
    const ordered = sum(
      lines.filter((row) => row.productId === product.id),
      (row) => Number(row.qty),
    );
    if (ordered >= stockOf(db, route?.van, product.id)) {
      setSkuFeedback("All available units are already in the invoice.");
      return;
    }
    setLines((rows) => {
      const existing = rows.find((row) => row.productId === product.id);
      if (existing)
        return rows.map((row) =>
          row.id === existing.id ? { ...row, qty: Number(row.qty) + 1 } : row,
        );
      const blank = rows.find((row) => !row.productId);
      if (blank)
        return rows.map((row) =>
          row.id === blank.id ? { ...row, productId: product.id } : row,
        );
      return [
        ...rows,
        {
          ...lineTemplate(Math.max(...rows.map((row) => row.id)) + 1),
          productId: product.id,
        },
      ];
    });
    setSku("");
    setSkuFeedback(product.name + " added.");
  }
  function useSuggestion() {
    const suggested = suggestion.items.filter((item) => item.quantity > 0);
    setLines(
      suggested.map((item, index) => ({
        ...lineTemplate(index + 1),
        productId: item.id,
        qty: item.quantity,
      })),
    );
  }
  function save(values) {
    if (!route || (fieldRoute && route.id !== fieldRoute.id) || !customer)
      throw new Error("Choose a route and an active customer.");
    if (
      lines.some(
        (line) =>
          !products.some((product) => product.id === line.productId) ||
          Number(line.qty) < 1,
      )
    )
      throw new Error("Choose an available product and quantity on each line.");
    const invoiceLines = lines.map((line) => {
      const product = byId(products, line.productId);
      return {
        productId: product.id,
        name: product.name,
        qty: Number(line.qty),
        price: product.price,
        discount: Number(line.discount),
      };
    });
    for (const line of invoiceLines) {
      if (
        sum(
          invoiceLines.filter((item) => item.productId === line.productId),
          (item) => item.qty,
        ) > stockOf(db, route.van, line.productId)
      )
        throw new Error(
          "The van has insufficient stock for " + line.name + ".",
        );
    }
    if (total <= 0) throw new Error("Enter a positive invoice amount.");
    const amount =
      values.method === "Credit"
        ? 0
        : Number(values.amount === "" ? total : values.amount);
    if (amount < 0 || amount > total || (!amount && values.method !== "Credit"))
      throw new Error(
        "Enter an amount received between ₹1 and the invoice total.",
      );
    if (
      total > amount &&
      customerDebt(db, customer.id) + total - amount > customer.limit
    )
      throw new Error(
        "The unpaid amount would exceed this customer’s credit limit.",
      );
    const invoice = {
      id: idFor(db.invoices, "INV-"),
      customerId: customer.id,
      routeId: route.id,
      van: route.van,
      date: db.settings.date,
      due: newDate(db.settings.date, customer.term),
      lines: invoiceLines,
      total,
    };
    let stock = db.stock;
    for (const line of invoiceLines)
      stock = adjustVan({ stock }, route.van, line.productId, -line.qty);
    const receipts = amount
      ? [
          ...db.receipts,
          {
            id: idFor(db.receipts, "REC-"),
            invoiceId: invoice.id,
            routeId: route.id,
            method: values.method,
            amount,
            date: db.settings.date,
          },
        ]
      : db.receipts;
    if (
      commit(
        { ...db, stock, receipts, invoices: [invoice, ...db.invoices] },
        "Invoice " + invoice.id + " issued.",
      ) === false
    )
      return;
    close();
    onIssued?.(invoice.id);
  }
  return (
    <Modal
      title="Issue an invoice"
      description="Sell from confirmed van stock and record payment or credit."
      close={close}
      variant="wide"
    >
      <Form
        cancel={close}
        submit={() => form.submit(save)}
        error={form.error}
        verb="Issue invoice"
      >
        <div className="command-checkout-grid">
          <div className="command-checkout-context">
            <div className="admin-field-grid">
              {fieldRoute ? (
                <div className="seller-checkout-route">
                  <strong>{fieldRoute.name}</strong>
                  <small>Van {fieldRoute.van}</small>
                </div>
              ) : (
                <Field
                  label="Selling route"
                  options={optionRows(
                    routes,
                    (row) => row.name + " · Van " + row.van,
                  )}
                  {...form.field("routeId")}
                />
              )}
              <Field
                label="Customer"
                searchable
                options={optionRows(customers, (row) => row.name)}
                {...form.field("customerId")}
              />
            </div>
            {fieldRoute && customer && (
              <div className="seller-credit-info">
                <strong>{money(creditAvailable)} credit available</strong>
                <small>
                  {money(customerDebt(db, customer.id))} outstanding ·{" "}
                  {customer.term} day terms
                </small>
              </div>
            )}
            {suggestion && (
              <details className="seller-suggestion">
                <summary>
                  <Sparkles size={17} aria-hidden="true" /> Suggest a reorder{" "}
                  <small>{suggestion.invoice.id}</small>
                </summary>
                <div className="seller-suggestion-body">
                  <p>
                    Based on the last invoice, limited to confirmed stock on
                    this van.
                  </p>
                  <ul>
                    {suggestion.items.map((item) => (
                      <li key={item.id}>
                        <strong>{item.name}</strong>
                        <span>
                          {item.previous} last order · {item.quantity} suggested
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Action
                    onClick={useSuggestion}
                    disabled={
                      !suggestion.items.some((item) => item.quantity > 0)
                    }
                  >
                    Use suggested items
                  </Action>
                </div>
              </details>
            )}
            {fieldRoute && (
              <div className="seller-sku">
                <div className="inline-form">
                  <Field
                    label="Product SKU"
                    placeholder="e.g. BEV-101"
                    required={false}
                    value={sku}
                    onChange={setSku}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        if (sku.trim()) addSku();
                      }
                    }}
                  />
                  <Action
                    icon={Barcode}
                    disabled={!sku.trim()}
                    onClick={addSku}
                  >
                    Add by SKU
                  </Action>
                </div>
                {skuFeedback && <small role="status">{skuFeedback}</small>}
              </div>
            )}
          </div>
          <div className="command-checkout-order">
            <div className="invoice-lines">
              {lines.map((line, index) => (
                <div className="invoice-line" key={line.id}>
                  <Field
                    label={"Product " + (index + 1)}
                    options={optionRows(
                      products,
                      (row) =>
                        row.name +
                        " · " +
                        stockOf(db, route?.van, row.id) +
                        " left",
                    )}
                    value={byId(products, line.productId)?.id ?? ""}
                    onChange={(value) =>
                      updateLine(line.id, "productId", value)
                    }
                  />
                  <Field
                    label={"Qty " + (index + 1)}
                    type="number"
                    min={1}
                    step="1"
                    value={line.qty}
                    onChange={(value) => updateLine(line.id, "qty", value)}
                  />
                  <Field
                    label={"Discount % " + (index + 1)}
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={line.discount}
                    onChange={(value) => updateLine(line.id, "discount", value)}
                  />
                  <Action
                    aria-label={"Remove item " + (index + 1)}
                    disabled={lines.length === 1}
                    onClick={() =>
                      setLines((rows) =>
                        rows.filter((row) => row.id !== line.id),
                      )
                    }
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Action>
                </div>
              ))}
              <Action
                icon={Plus}
                onClick={() =>
                  setLines((rows) => [
                    ...rows,
                    lineTemplate(Math.max(...rows.map((row) => row.id)) + 1),
                  ])
                }
              >
                Add line item
              </Action>
            </div>
            <div className="admin-field-grid">
              <Field
                label="Payment method"
                options={["Credit", ...paymentMethods]}
                {...form.field("method")}
              />
              {form.values.method !== "Credit" && (
                <Field
                  label="Amount received (₹)"
                  type="number"
                  min={1}
                  max={total}
                  step="1"
                  required={false}
                  placeholder={String(total)}
                  {...form.field("amount")}
                />
              )}
            </div>
            <div className="admin-total">
              <span>Invoice total</span>
              <strong>{money(total)}</strong>
            </div>
            {saveDraft && (
              <div>
                <Action
                  onClick={() => saveDraft({ values: form.values, lines })}
                >
                  Save draft
                </Action>
              </div>
            )}
          </div>
        </div>
      </Form>
    </Modal>
  );
}

export function ReceiptForm({
  db,
  commit,
  close,
  invoiceId = "",
  fieldRoute,
  customerId,
}) {
  const form = useForm({
    invoiceId,
    amount: "",
    method: "Cash",
    location: fieldRoute ? "On van" : "Office",
  });
  const outstanding = invoicesOutstanding(db).filter(
    (row) =>
      (!customerId || row.customerId === customerId) &&
      (!fieldRoute ||
        fieldRoute.visits.some(
          (visit) =>
            visit.customerId === row.customerId && visit.outcome !== "Missed",
        )),
  );
  const invoice = byId(outstanding, form.values.invoiceId);
  const availableOnVan = fieldRoute
    ? fieldRoute.status === "On route" && !isSettled(db, fieldRoute.id)
    : invoice &&
      invoice.date === db.settings.date &&
      !isSettled(db, invoice.routeId);
  function save(values) {
    const invoice = byId(outstanding, values.invoiceId),
      amount = Number(values.amount);
    if (!invoice || amount < 1 || amount > balance(db, invoice))
      throw new Error(
        "Choose an invoice and enter an amount within the outstanding balance.",
      );
    const collectOnVan = values.location === "On van";
    if (collectOnVan && !availableOnVan)
      throw new Error(
        "The selling route is closed or is on a different business date. Record the payment at the office.",
      );
    const receipt = {
      id: idFor(db.receipts, "REC-"),
      invoiceId: invoice.id,
      routeId: collectOnVan ? (fieldRoute?.id ?? invoice.routeId) : null,
      method: values.method,
      amount,
      date: db.settings.date,
    };
    if (
      commit(
        { ...db, receipts: [receipt, ...db.receipts] },
        "Payment " + receipt.id + " recorded.",
      ) !== false
    )
      close();
  }
  return (
    <Modal
      title="Record a payment"
      description="Apply a receipt to a customer’s outstanding invoice."
      close={close}
    >
      <Form
        cancel={close}
        submit={() => form.submit(save)}
        error={form.error}
        verb="Record payment"
      >
        <div className="admin-field-grid">
          <Field
            label="Outstanding invoice"
            searchable
            options={optionRows(outstanding, (row) => describeInvoice(db, row))}
            {...form.field("invoiceId")}
          />
          <Field
            label="Amount received (₹)"
            type="number"
            min={1}
            max={invoice ? balance(db, invoice) : undefined}
            step="1"
            {...form.field("amount")}
          />
          <Field
            label="Payment method"
            options={paymentMethods}
            {...form.field("method")}
          />
          {!fieldRoute && (
            <Field
              label="Collection location"
              options={availableOnVan ? ["Office", "On van"] : ["Office"]}
              {...form.field("location")}
            />
          )}
        </div>
      </Form>
    </Modal>
  );
}

export function InvoiceDetail({ db, row, close, pay, fieldCopy }) {
  const [copyStatus, setCopyStatus] = useState("");
  async function copy() {
    const summary = [
      db.settings.name + " invoice " + row.id,
      customerName(db, row.customerId) + " · " + dateLabel(row.date),
      ...row.lines.map(
        (line) => line.name + " × " + line.qty + " · " + money(lineTotal(line)),
      ),
      "Total " +
        money(row.total) +
        ", paid " +
        money(paid(db, row.id)) +
        ", outstanding " +
        money(balance(db, row)),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopyStatus("Invoice summary copied.");
    } catch {
      setCopyStatus("Clipboard is unavailable. Download the invoice instead.");
    }
  }
  return (
    <Modal
      title={row.id}
      description={
        customerName(db, row.customerId) + " · " + dateLabel(row.date)
      }
      close={close}
      variant="sheet"
    >
      <div className="admin-form-body">
        <Details
          items={[
            ["Route", routeName(db, row.routeId)],
            ["Van", "Van " + row.van],
            ["Due date", dateLabel(row.due)],
            [
              "Status",
              <Status key="invoice-status">{invoiceStatus(db, row)}</Status>,
            ],
          ]}
        />
        <div className="admin-stack-list">
          {row.lines.map((line, index) => (
            <div key={line.productId + "-" + index}>
              <Record
                title={line.name}
                detail={
                  line.qty +
                  " × " +
                  money(line.price) +
                  (line.discount ? " · " + line.discount + "% off" : "")
                }
              />
              <strong>{money(lineTotal(line))}</strong>
            </div>
          ))}
        </div>
        <Details
          items={[
            ["Total", money(row.total)],
            ["Collected", money(paid(db, row.id))],
            ["Credit notes", money(credited(db, row.id))],
            ["Outstanding", money(balance(db, row))],
          ]}
        />
      </div>
      {copyStatus && (
        <p className="admin-padding" role="status">
          {copyStatus}
        </p>
      )}
      <div className="admin-modal-actions">
        {fieldCopy && (
          <Action icon={Copy} onClick={copy}>
            Copy summary
          </Action>
        )}
        <Action
          icon={Download}
          onClick={() =>
            csv(
              row.id,
              [
                "Invoice",
                "Customer",
                "Product",
                "Units",
                "Rate",
                "Discount %",
                "Line total",
              ],
              row.lines.map((line) => [
                row.id,
                customerName(db, row.customerId),
                line.name,
                line.qty,
                line.price,
                line.discount,
                lineTotal(line),
              ]),
            )
          }
        >
          Download invoice
        </Action>
        {pay && balance(db, row) > 0 && (
          <Action tone="primary" onClick={pay}>
            Record payment
          </Action>
        )}
      </div>
    </Modal>
  );
}

export function Invoices({ db, commit }) {
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);
  const row = byId(db.invoices, open?.id);
  return (
    <>
      <PageHead
        title="Sales & invoices"
        description="Issue sales from van stock, track credit and review invoice line items."
        action={
          <Action
            tone="primary"
            icon={Plus}
            onClick={() => setOpen({ type: "new" })}
          >
            New invoice
          </Action>
        }
      />
      <Summary
        items={[
          ["Invoices", db.invoices.length],
          ["Gross invoiced", money(sum(db.invoices, (row) => row.total))],
          ["Outstanding", money(sum(db.invoices, (row) => balance(db, row)))],
        ]}
      />
      <Records
        title="Invoice register"
        icon={ReceiptText}
        rows={db.invoices}
        status={(row) => invoiceStatus(db, row)}
        statuses={["Paid", "Part paid", "Open", "Overdue"]}
        onOpen={(row) => setOpen({ type: "detail", id: row.id })}
        searchText={(row) =>
          [
            row.id,
            customerName(db, row.customerId),
            routeName(db, row.routeId),
          ].join(" ")
        }
        columns={[
          [
            "Invoice",
            (row) => <Record title={row.id} detail={dateLabel(row.date)} />,
          ],
          ["Customer", (row) => customerName(db, row.customerId)],
          ["Total", (row) => money(row.total)],
          ["Outstanding", (row) => money(balance(db, row))],
          [
            "Status",
            (row) => (
              <Status key="invoice-status">{invoiceStatus(db, row)}</Status>
            ),
          ],
        ]}
      />
      {open?.type === "new" && (
        <InvoiceForm db={db} commit={commit} close={close} />
      )}
      {open?.type === "detail" && row && (
        <InvoiceDetail
          db={db}
          row={row}
          close={close}
          pay={() => setOpen({ type: "pay", id: row.id })}
        />
      )}
      {open?.type === "pay" && (
        <ReceiptForm
          db={db}
          commit={commit}
          close={close}
          invoiceId={open.id}
        />
      )}
    </>
  );
}

export function Collections({ db, commit }) {
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);
  const row = byId(db.receipts, open);
  return (
    <>
      <PageHead
        title="Collections"
        description="Record invoice payments and track receipts by payment method."
        action={
          <Action tone="primary" icon={Plus} onClick={() => setOpen("new")}>
            Record payment
          </Action>
        }
      />
      <Summary
        items={[
          ["Total receipts", money(sum(db.receipts, (row) => row.amount))],
          [
            "Cash",
            money(
              sum(
                db.receipts.filter((row) => row.method === "Cash"),
                (row) => row.amount,
              ),
            ),
          ],
          [
            "Digital & bank",
            money(
              sum(
                db.receipts.filter((row) => row.method !== "Cash"),
                (row) => row.amount,
              ),
            ),
          ],
        ]}
      />
      <Records
        title="Receipt ledger"
        icon={Wallet}
        rows={db.receipts}
        status={(row) => row.method}
        statuses={paymentMethods}
        onOpen={(row) => setOpen(row.id)}
        searchText={(row) =>
          [
            row.id,
            row.invoiceId,
            customerName(db, byId(db.invoices, row.invoiceId)?.customerId),
            row.method,
          ].join(" ")
        }
        columns={[
          [
            "Receipt",
            (row) => <Record title={row.id} detail={dateLabel(row.date)} />,
          ],
          ["Invoice", (row) => row.invoiceId],
          [
            "Customer",
            (row) =>
              customerName(db, byId(db.invoices, row.invoiceId)?.customerId),
          ],
          ["Method", (row) => row.method],
          ["Amount", (row) => money(row.amount)],
        ]}
      />
      {open === "new" && <ReceiptForm db={db} commit={commit} close={close} />}
      {row && (
        <Modal
          title={row.id}
          description={"Receipt for " + row.invoiceId}
          close={close}
        >
          <div className="admin-form-body">
            <Details
              items={[
                ["Amount", money(row.amount)],
                ["Date", dateLabel(row.date)],
                ["Method", row.method],
                [
                  "Collection point",
                  row.routeId ? routeName(db, row.routeId) : "Office",
                ],
              ]}
            />
          </div>
        </Modal>
      )}
    </>
  );
}

export function ReturnForm({
  db,
  commit,
  close,
  fieldRoute,
  initialType = "Customer return",
  initialInvoiceId = "",
}) {
  const form = useForm({
    type: initialType,
    invoiceId: initialInvoiceId,
    lineId: "",
    van: fieldRoute?.van ?? "",
    productId: "",
    condition: "Sellable",
    quantity: "",
    reason: "",
  });
  const allowedInvoices = db.invoices.filter(
    (row) =>
      !fieldRoute ||
      fieldRoute.visits.some(
        (visit) =>
          visit.customerId === row.customerId && visit.outcome !== "Missed",
      ),
  );
  const invoice = byId(allowedInvoices, form.values.invoiceId);
  const receivingVan = fieldRoute?.van ?? invoice?.van;
  const lines =
    invoice?.lines.map((line, index) => ({
      ...line,
      id: invoice.id + "-" + index,
    })) ?? [];
  const line = byId(lines, form.values.lineId);
  const available = line
    ? line.qty -
      sum(
        db.returns.filter((row) => row.lineId === line.id),
        (row) => row.quantity,
      )
    : 0;
  const returnToVan = (quantity) =>
    invoice &&
    !isSettled(db, fieldRoute?.id ?? invoice.routeId) &&
    vanUnits(db, receivingVan) +
      quantity +
      sum(activeLoads(db, receivingVan), (load) => load.dispatch) <=
      byId(db.vans, receivingVan).capacity;
  function save(values) {
    const quantity = Number(values.quantity),
      reason = values.reason.trim();
    if (fieldRoute && fieldRoute.status !== "On route")
      throw new Error("The route must be active to record a return.");
    if (quantity < 1 || !reason)
      throw new Error("Enter a quantity and reason.");
    if (values.type === "Van damage") {
      if (
        !values.van ||
        !values.productId ||
        quantity > stockOf(db, values.van, values.productId)
      )
        throw new Error(
          "Choose a van and a product it has enough stock to write off.",
        );
      if (
        !db.routes.some(
          (r) =>
            r.van === values.van &&
            r.date === db.settings.date &&
            !isSettled(db, r.id) &&
            r.status !== "Planned",
        )
      )
        throw new Error(
          "Record van damage before closing its route settlement.",
        );
      const row = {
        id: idFor(db.returns, "RET-"),
        type: values.type,
        productId: values.productId,
        van: values.van,
        routeId: fieldRoute?.id,
        date: db.settings.date,
        condition: "Damaged",
        quantity,
        credit: 0,
        refund: 0,
        reason,
      };
      commit(
        {
          ...db,
          stock: adjustVan(db, values.van, values.productId, -quantity),
          returns: [row, ...db.returns],
        },
        "Damaged stock written off.",
      );
    } else {
      if (!line || quantity > available)
        throw new Error(
          "Choose an invoice line and enter a quantity within the returnable balance.",
        );
      const remainingTotal = lineTotal({ ...line, qty: available });
      const credit =
        remainingTotal - lineTotal({ ...line, qty: available - quantity });
      const refund = Math.max(0, credit - balance(db, invoice));
      const row = {
        id: idFor(db.returns, "RET-"),
        type: values.type,
        invoiceId: invoice.id,
        lineId: values.lineId,
        productId: line.productId,
        routeId: fieldRoute?.id ?? invoice.routeId,
        van: receivingVan,
        date: db.settings.date,
        condition: values.condition,
        quantity,
        credit,
        refund,
        reason,
      };
      const backToVan =
        values.condition === "Sellable" && returnToVan(quantity);
      const stock = backToVan
        ? adjustVan(db, receivingVan, line.productId, quantity)
        : db.stock;
      const lots =
        values.condition === "Sellable" && !backToVan
          ? [
              ...db.lots,
              {
                id: idFor(db.lots, "LOT-"),
                productId: line.productId,
                batch: "RETURN-" + row.id,
                quantity,
                expiry: "",
              },
            ]
          : db.lots;
      commit(
        { ...db, stock, lots, returns: [row, ...db.returns] },
        "Return and credit note recorded.",
      );
    }
    close();
  }
  return (
    <Modal
      close={close}
      title="Record return or damage"
      description="Restock sellable returns, record credit notes or write off damaged van stock."
    >
      <Form
        cancel={close}
        submit={() => form.submit(save)}
        error={form.error}
        verb="Save record"
      >
        <div className="admin-field-grid">
          <Field
            label="Record type"
            options={["Customer return", "Van damage"]}
            {...form.field("type")}
          />
          {form.values.type === "Customer return" ? (
            <>
              <Field
                label="Original invoice"
                searchable
                options={optionRows(
                  db.invoices,
                  (row) => row.id + " · " + customerName(db, row.customerId),
                )}
                {...form.field("invoiceId")}
              />
              <Field
                label="Invoice item"
                options={optionRows(
                  lines,
                  (row) => row.name + " · " + row.qty + " sold",
                )}
                {...form.field("lineId")}
                value={line?.id ?? ""}
              />
              <Field
                label="Return condition"
                options={["Sellable", "Damaged"]}
                {...form.field("condition")}
              />
            </>
          ) : (
            <>
              {!fieldRoute && (
                <Field
                  label="Van"
                  options={optionRows(db.vans, (row) => "Van " + row.id)}
                  {...form.field("van")}
                />
              )}
              <Field
                label="Product"
                options={optionRows(
                  db.products.filter(
                    (row) => stockOf(db, form.values.van, row.id) > 0,
                  ),
                  (row) => row.name,
                )}
                {...form.field("productId")}
              />
            </>
          )}
          <Field
            label="Quantity"
            type="number"
            min={1}
            max={line ? available : undefined}
            step="1"
            {...form.field("quantity")}
          />
          <Field label="Reason" {...form.field("reason")} />
        </div>
        {line && (
          <Details
            items={[
              ["Returnable units", available],
              [
                "Credit note",
                money(
                  lineTotal({ ...line, qty: available }) -
                    lineTotal({
                      ...line,
                      qty: Math.max(
                        0,
                        available - Number(form.values.quantity),
                      ),
                    }),
                ),
              ],
              [
                "Sellable stock destination",
                form.values.condition === "Damaged"
                  ? "Write-off"
                  : returnToVan(Number(form.values.quantity))
                    ? "Van " + receivingVan
                    : "Warehouse",
              ],
            ]}
          />
        )}
      </Form>
    </Modal>
  );
}

export function Returns({ db, commit }) {
  const [open, setOpen] = useState(null);
  const row = byId(db.returns, open);
  const close = () => setOpen(null);
  return (
    <>
      <PageHead
        title="Returns & damages"
        description="Log stock exceptions and see which returns resulted in a credit."
        action={
          <Action tone="primary" icon={Plus} onClick={() => setOpen("new")}>
            Record return or damage
          </Action>
        }
      />
      <Summary
        items={[
          [
            "Customer returns",
            db.returns.filter((row) => row.type === "Customer return").length,
          ],
          [
            "Damaged units",
            sum(
              db.returns.filter((row) => row.condition === "Damaged"),
              (row) => row.quantity,
            ),
          ],
          ["Credit issued", money(sum(db.returns, (row) => row.credit))],
        ]}
      />
      <Records
        title="Returns register"
        icon={RotateCcw}
        rows={db.returns}
        statuses={["Sellable", "Damaged"]}
        status={(row) => row.condition}
        onOpen={(row) => setOpen(row.id)}
        empty={{
          title: "No returns or damages recorded",
          description:
            "Record the first return against an invoice or report damage from van stock.",
        }}
        searchText={(row) =>
          [
            row.id,
            row.type,
            row.invoiceId,
            productName(db, row.productId),
            row.reason,
          ].join(" ")
        }
        columns={[
          ["Record", (row) => <Record title={row.id} detail={row.type} />],
          ["Product", (row) => productName(db, row.productId)],
          ["Quantity", (row) => row.quantity],
          ["Credit", (row) => money(row.credit)],
          [
            "Condition",
            (row) => <Status key="return-condition">{row.condition}</Status>,
          ],
        ]}
      />
      {open === "new" && <ReturnForm db={db} commit={commit} close={close} />}
      {row && (
        <Modal close={close} title={row.id} description={row.type}>
          <div className="admin-form-body">
            <Details
              items={[
                ["Invoice", row.invoiceId],
                ["Product", productName(db, row.productId)],
                ["Quantity", row.quantity],
                ["Credit note", money(row.credit)],
                ["Refund balance", money(row.refund)],
                ["Reason", row.reason],
                [
                  "Condition",
                  <Status key="return-condition">{row.condition}</Status>,
                ],
              ]}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
