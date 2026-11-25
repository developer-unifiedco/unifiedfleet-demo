import { useState } from "react";
import {
  ArrowRightLeft,
  Boxes,
  PackageOpen,
  Plus,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import {
  Action,
  Details,
  Dropdown,
  Field,
  Form,
  Modal,
  optionRows,
  PageHead,
  Panel,
  Record,
  Records,
  Status,
  Summary,
  useForm,
} from "../components/AdminUI";
import {
  activeLoads,
  adjustVan,
  byId,
  dateLabel,
  idFor,
  productName,
  replace,
  stockOf,
  sum,
  vanUnits,
} from "../workspace";

const vanLabel = (van) => "Van " + van.id + " · " + van.registration;
const lotLabel = (db, lot) =>
  productName(db, lot.productId) +
  " · " +
  lot.batch +
  " · " +
  lot.quantity +
  " available";
const lotStatus = (db, lot) =>
  lot.expiry && lot.expiry < db.settings.date
    ? "Expired"
    : lot.quantity <= 25
      ? "Low stock"
      : "Available";
const movement = (db, info) => ({
  id: idFor(db.movements, "MOV-"),
  date: db.settings.date,
  ...info,
});

function WarehouseForm({ db, commit, close, lot }) {
  const form = useForm(
    lot
      ? { quantity: lot.quantity, reason: "" }
      : { productId: "", batch: "", quantity: "", expiry: "" },
    (values) => {
      const quantity = Number(values.quantity);
      if (lot) {
        if (!values.reason.trim())
          throw new Error("Enter a reason for the stock adjustment.");
        if (quantity === lot.quantity)
          throw new Error("Enter a different counted quantity.");
        commit(
          {
            ...db,
            lots: replace(db.lots, { ...lot, quantity }),
            movements: [
              movement(db, {
                productId: lot.productId,
                type: "Warehouse adjustment",
                quantity: quantity - lot.quantity,
                note: values.reason.trim(),
              }),
              ...db.movements,
            ],
          },
          "Warehouse stock adjusted.",
        );
      } else {
        const batch = values.batch.trim();
        if (!values.productId || !batch || quantity < 1)
          throw new Error(
            "Choose a product and enter a batch and receiving quantity.",
          );
        if (
          db.lots.some(
            (item) =>
              item.productId === values.productId &&
              item.batch.toLowerCase() === batch.toLowerCase(),
          )
        )
          throw new Error("This batch exists. Open it to adjust the quantity.");
        if (values.expiry && values.expiry < db.settings.date)
          throw new Error("Enter an expiry on or after the business date.");
        commit(
          {
            ...db,
            lots: [
              ...db.lots,
              { ...values, batch, quantity, id: idFor(db.lots, "LOT-") },
            ],
            movements: [
              movement(db, {
                productId: values.productId,
                type: "Warehouse receipt",
                quantity,
                note: batch,
              }),
              ...db.movements,
            ],
          },
          "Batch received.",
        );
      }
      close();
    },
  );
  return (
    <Modal
      title={lot ? "Adjust warehouse count" : "Receive a stock batch"}
      description={
        lot
          ? lot.batch + " · " + productName(db, lot.productId)
          : "Record the quantity physically received at the depot."
      }
      close={close}
    >
      <Form
        submit={form.submit}
        error={form.error}
        cancel={close}
        verb={lot ? "Save adjustment" : "Receive batch"}
      >
        <div className="admin-field-grid">
          {!lot && (
            <>
              <Field
                label="Product"
                options={optionRows(
                  db.products.filter((row) => row.status === "Active"),
                  (row) => row.name,
                )}
                {...form.field("productId")}
              />
              <Field label="Batch reference" {...form.field("batch")} />
              <Field
                label="Expiry date"
                required={false}
                type="date"
                {...form.field("expiry")}
              />
            </>
          )}
          <Field
            label={lot ? "Counted quantity" : "Received quantity"}
            type="number"
            min={lot ? 0 : 1}
            step="1"
            {...form.field("quantity")}
          />
          {lot && <Field label="Adjustment reason" {...form.field("reason")} />}
        </div>
      </Form>
    </Modal>
  );
}

export function Warehouse({ db, commit }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHead
        title="Warehouse stock"
        description="Receive batches, review expiry dates and reconcile depot stock."
        action={
          <Action tone="primary" icon={Plus} onClick={() => setOpen("new")}>
            Receive stock
          </Action>
        }
      />
      <Summary
        items={[
          ["Stock batches", db.lots.length],
          ["Units on hand", sum(db.lots, (row) => row.quantity)],
          [
            "Low-stock batches",
            db.lots.filter((row) => lotStatus(db, row) === "Low stock").length,
          ],
        ]}
      />
      <Records
        title="Batch inventory"
        icon={WarehouseIcon}
        rows={db.lots}
        statuses={["Available", "Low stock", "Expired"]}
        status={(row) => lotStatus(db, row)}
        onOpen={setOpen}
        getName={(row) => row.batch}
        searchText={(row) => row.batch + " " + productName(db, row.productId)}
        columns={[
          [
            "Product",
            (row) => (
              <Record
                title={productName(db, row.productId)}
                detail={byId(db.products, row.productId)?.sku}
              />
            ),
          ],
          ["Batch", (row) => row.batch],
          [
            "On hand",
            (row) =>
              row.quantity +
              " " +
              (byId(db.products, row.productId)?.unit ?? "").toLowerCase(),
          ],
          ["Expiry", (row) => dateLabel(row.expiry)],
          ["Status", (row) => <Status>{lotStatus(db, row)}</Status>],
        ]}
      />
      <MovementLog
        db={db}
        rows={db.movements.filter((row) => row.type.startsWith("Warehouse"))}
      />
      {open && (
        <WarehouseForm
          db={db}
          commit={commit}
          close={() => setOpen(null)}
          lot={open === "new" ? null : open}
        />
      )}
    </>
  );
}

export function LoadForm({ db, commit, close, row }) {
  const form = useForm(
    row
      ? { received: row.dispatch, note: "" }
      : { van: "", lotId: "", dispatch: "" },
    (values) => {
      if (row) {
        if (row.status !== "In transit")
          throw new Error("This load has already been received.");
        const received = Number(values.received);
        if (received > row.dispatch || received < 0)
          throw new Error(
            "Received stock must be between zero and the dispatched quantity.",
          );
        const difference = row.dispatch - received;
        if (difference && !values.note.trim())
          throw new Error("Enter a reason for the missing units.");
        const next = {
          ...row,
          received,
          note: values.note.trim(),
          status: difference ? "Variance" : "Confirmed",
        };
        commit(
          {
            ...db,
            loads: replace(db.loads, next),
            stock: adjustVan(db, row.van, row.productId, received),
            movements: [
              movement(db, {
                productId: row.productId,
                van: row.van,
                type: "Load received",
                quantity: received,
                note: row.id,
              }),
              ...db.movements,
            ],
          },
          difference
            ? "Received stock recorded. Variance flagged."
            : "Van stock confirmed.",
        );
      } else {
        const lot = byId(db.lots, values.lotId),
          van = byId(db.vans, values.van),
          dispatch = Number(values.dispatch);
        if (
          !lot ||
          lotStatus(db, lot) === "Expired" ||
          !van ||
          van.status !== "Available"
        )
          throw new Error(
            "Choose an available van and a valid warehouse batch.",
          );
        if (dispatch < 1 || dispatch > lot.quantity)
          throw new Error(
            "Dispatched quantity exceeds available warehouse stock.",
          );
        const available =
          van.capacity -
          vanUnits(db, van.id) -
          sum(activeLoads(db, van.id), (row) => row.dispatch);
        if (dispatch > available)
          throw new Error(
            "Van " + van.id + " has room for " + available + " units.",
          );
        const next = {
          id: idFor(db.loads, "LOD-"),
          van: van.id,
          lotId: lot.id,
          productId: lot.productId,
          dispatch,
          date: db.settings.date,
          status: "In transit",
        };
        commit(
          {
            ...db,
            loads: [next, ...db.loads],
            lots: replace(db.lots, {
              ...lot,
              quantity: lot.quantity - dispatch,
            }),
          },
          "Load dispatched from the warehouse.",
        );
      }
      close();
    },
  );
  return (
    <Modal
      title={row ? "Confirm received stock" : "Dispatch a van load"}
      description={
        row
          ? row.id + " · Van " + row.van
          : "Choose the depot batch and van receiving the goods."
      }
      close={close}
    >
      <Form
        submit={form.submit}
        error={form.error}
        cancel={close}
        verb={row ? "Confirm receipt" : "Dispatch load"}
      >
        {row && (
          <Details
            items={[
              ["Product", productName(db, row.productId)],
              ["Dispatched", row.dispatch],
            ]}
          />
        )}
        <div className="admin-field-grid">
          {row ? (
            <>
              <Field
                label="Received quantity"
                type="number"
                min={0}
                max={row.dispatch}
                step="1"
                {...form.field("received")}
              />
              <Field
                label="Variance note"
                required={false}
                {...form.field("note")}
              />
            </>
          ) : (
            <>
              <Field
                label="Van"
                options={optionRows(
                  db.vans.filter((van) => van.status === "Available"),
                  vanLabel,
                )}
                {...form.field("van")}
              />
              <Field
                label="Warehouse batch"
                options={optionRows(
                  db.lots
                    .filter(
                      (lot) =>
                        lot.quantity > 0 &&
                        lotStatus(db, lot) !== "Expired" &&
                        byId(db.products, lot.productId)?.status === "Active",
                    )
                    .sort((a, b) =>
                      (a.expiry || "9999").localeCompare(b.expiry || "9999"),
                    ),
                  (lot) => lotLabel(db, lot),
                )}
                {...form.field("lotId")}
              />
              <Field
                label="Dispatch quantity"
                type="number"
                min={1}
                step="1"
                {...form.field("dispatch")}
              />
            </>
          )}
        </div>
      </Form>
    </Modal>
  );
}

function LoadDetail({ db, commit, close, row }) {
  const form = useForm({ resolution: "", resolutionNote: "" }, (values) => {
    if (!values.resolution || !values.resolutionNote.trim())
      throw new Error("Choose a resolution and enter a note.");
    const lot = byId(db.lots, row.lotId);
    const quantity = row.dispatch - row.received;
    const recovered = values.resolution === "Return missing stock to warehouse";
    commit(
      {
        ...db,
        loads: replace(db.loads, { ...row, ...values, status: "Resolved" }),
        lots: recovered
          ? replace(db.lots, { ...lot, quantity: lot.quantity + quantity })
          : db.lots,
        movements: [
          movement(db, {
            productId: row.productId,
            van: row.van,
            type: recovered ? "Warehouse recovery" : "Load write-off",
            quantity: recovered ? quantity : -quantity,
            note: values.resolutionNote.trim(),
          }),
          ...db.movements,
        ],
      },
      "Load variance resolved.",
    );
    close();
  });
  const detail = (
    <Details
      items={[
        ["Van", "Van " + row.van],
        ["Product", productName(db, row.productId)],
        ["Dispatched", row.dispatch],
        ["Received", row.received],
        ["Missing", row.dispatch - row.received],
        ["Status", <Status key="load-status">{row.status}</Status>],
        ["Variance note", row.note],
        ...(row.resolution
          ? [
              ["Resolution", row.resolution],
              ["Resolution note", row.resolutionNote],
            ]
          : []),
      ]}
    />
  );
  return (
    <Modal
      title={"Load " + row.id}
      description={dateLabel(row.date)}
      close={close}
    >
      {row.status === "Variance" ? (
        <Form
          cancel={close}
          submit={form.submit}
          error={form.error}
          verb="Resolve variance"
        >
          {detail}
          <div className="admin-field-grid">
            <Field
              label="Resolution"
              options={[
                "Return missing stock to warehouse",
                "Write off missing stock",
              ]}
              {...form.field("resolution")}
            />
            <Field label="Resolution note" {...form.field("resolutionNote")} />
          </div>
        </Form>
      ) : (
        <div className="admin-form-body">{detail}</div>
      )}
    </Modal>
  );
}

export function Loading({ db, commit }) {
  const [open, setOpen] = useState(null);
  const row = byId(db.loads, open),
    close = () => setOpen(null);
  return (
    <>
      <PageHead
        title="Van loading"
        description="Dispatch depot stock, confirm receipts and resolve any missing units."
        action={
          <Action
            tone="primary"
            icon={PackageOpen}
            onClick={() => setOpen("new")}
          >
            Dispatch load
          </Action>
        }
      />
      <Summary
        items={[
          [
            "In transit",
            db.loads.filter((row) => row.status === "In transit").length,
          ],
          [
            "Received",
            db.loads.filter((row) =>
              ["Confirmed", "Resolved"].includes(row.status),
            ).length,
          ],
          [
            "To reconcile",
            db.loads.filter((row) => row.status === "Variance").length,
          ],
        ]}
      />
      <Records
        title="Stock handovers"
        icon={PackageOpen}
        rows={db.loads}
        statuses={["In transit", "Confirmed", "Variance", "Resolved"]}
        onOpen={(row) => setOpen(row.id)}
        searchText={(row) =>
          [
            row.id,
            "Van " + row.van,
            productName(db, row.productId),
            row.status,
          ].join(" ")
        }
        columns={[
          [
            "Load",
            (row) => <Record title={row.id} detail={dateLabel(row.date)} />,
          ],
          ["Van", (row) => "Van " + row.van],
          ["Product", (row) => productName(db, row.productId)],
          ["Dispatched", (row) => row.dispatch],
          ["Received", (row) => row.received ?? "—"],
          ["Status", (row) => <Status key="load-status">{row.status}</Status>],
        ]}
      />
      {(open === "new" || row?.status === "In transit") && (
        <LoadForm db={db} commit={commit} close={close} row={row} />
      )}
      {row && row.status !== "In transit" && (
        <LoadDetail db={db} commit={commit} close={close} row={row} />
      )}
    </>
  );
}

function UnloadForm({ db, commit, close, van }) {
  const form = useForm(
    { van: van === "All vans" ? "" : van, lotId: "", quantity: "" },
    (values) => {
      const lot = byId(db.lots, values.lotId),
        quantity = Number(values.quantity);
      if (
        !values.van ||
        !lot ||
        quantity < 1 ||
        quantity > stockOf(db, values.van, lot.productId)
      )
        throw new Error(
          "Choose a matching warehouse batch and enter a quantity available on the van.",
        );
      commit(
        {
          ...db,
          lots: replace(db.lots, { ...lot, quantity: lot.quantity + quantity }),
          stock: adjustVan(db, values.van, lot.productId, -quantity),
          movements: [
            movement(db, {
              productId: lot.productId,
              van: values.van,
              type: "Unload to warehouse",
              quantity,
              note: lot.batch,
            }),
            ...db.movements,
          ],
        },
        "Stock unloaded to the warehouse.",
      );
      close();
    },
  );
  const lots = db.lots.filter(
    (lot) =>
      stockOf(db, form.values.van, lot.productId) > 0 &&
      lotStatus(db, lot) !== "Expired",
  );
  return (
    <Modal
      title="Unload van stock"
      description="Return sellable stock to a matching depot batch."
      close={close}
    >
      <Form
        submit={form.submit}
        error={form.error}
        cancel={close}
        verb="Unload stock"
      >
        <div className="admin-field-grid">
          <Field
            label="Van"
            options={optionRows(db.vans, vanLabel)}
            {...form.field("van")}
          />
          <Field
            label="Destination batch"
            options={optionRows(lots, (lot) => lotLabel(db, lot))}
            {...form.field("lotId")}
            value={byId(lots, form.values.lotId)?.id ?? ""}
          />
          <Field
            label="Unload quantity"
            type="number"
            min={1}
            step="1"
            {...form.field("quantity")}
          />
        </div>
      </Form>
    </Modal>
  );
}

function MovementLog({ db, rows }) {
  return (
    <Panel title="Stock movement history" icon={ArrowRightLeft}>
      {rows.length ? (
        <div className="admin-stack-list">
          {rows.map((row) => (
            <div key={row.id}>
              <Record
                title={row.type + " · " + productName(db, row.productId)}
                detail={
                  dateLabel(row.date) + (row.note ? " · " + row.note : "")
                }
              />
              <strong>{row.quantity} units</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="admin-padding">New stock movements appear here.</p>
      )}
    </Panel>
  );
}

export function VanInventory({ db, commit }) {
  const [van, setVan] = useState("All vans");
  const [open, setOpen] = useState(false);
  const rows = db.stock
    .filter(
      (row) => row.quantity > 0 && (van === "All vans" || row.van === van),
    )
    .map((row) => ({ ...row, id: row.van + "/" + row.productId }));
  return (
    <>
      <PageHead
        title="Van inventory"
        description="Review sellable quantities and unload unsold stock to the depot."
        action={
          <Action
            tone="primary"
            icon={ArrowRightLeft}
            onClick={() => setOpen(true)}
          >
            Unload stock
          </Action>
        }
      />
      <div className="admin-inline-controls">
        <Dropdown
          label="Filter by van"
          options={["All vans", ...optionRows(db.vans, vanLabel)]}
          value={van}
          onChange={setVan}
        />
      </div>
      <Summary
        items={[
          ["Vans with stock", new Set(rows.map((row) => row.van)).size],
          ["Sellable units", sum(rows, (row) => row.quantity)],
          [
            "In transit",
            sum(
              db.loads.filter(
                (row) =>
                  row.status === "In transit" &&
                  (van === "All vans" || row.van === van),
              ),
              (row) => row.dispatch,
            ),
          ],
        ]}
      />
      <Records
        title="Van stock balances"
        icon={Boxes}
        rows={rows}
        searchText={(row) =>
          "Van " + row.van + " " + productName(db, row.productId)
        }
        columns={[
          [
            "Van",
            (row) => (
              <Record
                title={"Van " + row.van}
                detail={byId(db.vans, row.van)?.registration}
              />
            ),
          ],
          ["Product", (row) => productName(db, row.productId)],
          ["Sellable quantity", (row) => row.quantity],
          ["Selling unit", (row) => byId(db.products, row.productId)?.unit],
        ]}
      />
      <MovementLog
        db={db}
        rows={db.movements.filter(
          (row) => row.van && (van === "All vans" || row.van === van),
        )}
      />
      {open && (
        <UnloadForm
          db={db}
          commit={commit}
          van={van}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
