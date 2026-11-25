import { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import {
  Details,
  Field,
  Form,
  Jump,
  Modal,
  PageHead,
  Record,
  Records,
  Status,
  Summary,
  useForm,
} from "../components/AdminUI";
import { money } from "../demo";
import {
  activeLoads,
  adjustVan,
  byId,
  cashForRoute,
  dateLabel,
  idFor,
  replace,
  routeName,
  sum,
} from "../workspace";

function SettlementDetail({ db, commit, row, close }) {
  const route = byId(db.routes, row.routeId);
  const closed = row.status === "Closed";
  const products = closed
    ? row.stock
    : db.stock
        .filter((item) => item.van === row.van && item.quantity > 0)
        .map((item) => ({
          id: item.productId,
          name: byId(db.products, item.productId)?.name,
          expected: item.quantity,
        }));
  const defaults = Object.fromEntries(
    products.map((item) => [
      item.id,
      row.stock?.find((line) => line.id === item.id)?.counted ?? item.expected,
    ]),
  );
  const expectedCash = closed
    ? row.expectedCash
    : cashForRoute(db, row.routeId);
  const form = useForm(
    {
      countedCash: row.countedCash ?? expectedCash,
      note: row.note ?? "",
      action: "Save for review",
      ...defaults,
    },
    (values) => {
      const countedCash = Number(values.countedCash);
      const stock = products.map((item) => ({
        ...item,
        counted: Number(values[item.id]),
      }));
      const variance = countedCash - expectedCash;
      const hasVariance =
        variance !== 0 || stock.some((item) => item.counted !== item.expected);
      if (hasVariance && !values.note.trim())
        throw new Error(
          "Add a reconciliation note for cash or stock differences.",
        );
      const shouldClose = values.action === "Close settlement";
      if (
        shouldClose &&
        (route.status !== "Complete" ||
          activeLoads(db, row.van).length ||
          db.loads.some(
            (load) => load.van === row.van && load.status === "Variance",
          ))
      )
        throw new Error(
          "Complete the route and resolve outstanding load handovers before closing.",
        );
      if (
        shouldClose &&
        sum(stock, (item) => item.counted) > byId(db.vans, row.van).capacity
      ) {
        throw new Error("Counted stock would exceed this van’s capacity.");
      }
      let newStock = db.stock;
      const movements = [...db.movements];
      if (shouldClose)
        for (const item of stock) {
          const difference = item.counted - item.expected;
          if (!difference) continue;
          newStock = adjustVan(
            { stock: newStock },
            row.van,
            item.id,
            difference,
          );
          movements.unshift({
            id: idFor(movements, "MOV-"),
            productId: item.id,
            van: row.van,
            date: db.settings.date,
            type: "Settlement adjustment",
            quantity: difference,
            note: row.id,
          });
        }
      const next = {
        ...row,
        cashVariance: variance,
        expectedCash,
        countedCash,
        stock,
        note: values.note.trim(),
        status: shouldClose ? "Closed" : "Needs review",
      };
      commit(
        {
          ...db,
          settlements: replace(db.settlements, next),
          stock: newStock,
          movements,
        },
        shouldClose ? "Route settlement closed." : "Settlement counts saved.",
      );
      close();
    },
  );
  const cashDifference = Number(form.values.countedCash) - expectedCash;
  const header = (
    <Details
      items={[
        ["Status", <Status key="settlement-status">{row.status}</Status>],
        ["Expected cash", money(expectedCash)],
        ["Cash variance", money(cashDifference)],
        ["Route status", route.status],
      ]}
    />
  );
  return (
    <Modal
      title={row.id + " · " + route.name}
      description={"Van " + row.van + " · " + dateLabel(row.date)}
      close={close}
    >
      {row.sellerSubmission && (
        <div className="admin-padding">
          <Details
            items={[
              [
                "Submitted by",
                byId(db.people, row.sellerSubmission.sellerId)?.name ??
                  "Van seller",
              ],
              ["Seller’s cash count", money(row.sellerSubmission.countedCash)],
              [
                "Seller’s stock count",
                sum(row.sellerSubmission.stock, (item) => item.counted) +
                  " units",
              ],
              ["Seller’s handover note", row.sellerSubmission.note || "—"],
            ]}
          />
        </div>
      )}
      {closed ? (
        <div className="admin-form-body">
          {header}
          <Details
            items={[
              ["Counted cash", money(row.countedCash)],
              ["Note", row.note || "—"],
              ...products.map((item) => [
                item.name,
                item.counted + " counted / " + item.expected + " expected",
              ]),
            ]}
          />
        </div>
      ) : (
        <Form
          cancel={close}
          submit={form.submit}
          error={form.error}
          verb={
            form.values.action === "Close settlement"
              ? "Close settlement"
              : "Save counts"
          }
        >
          {header}
          <div className="admin-field-grid">
            <Field
              label="Counted cash (₹)"
              type="number"
              min={0}
              step="1"
              {...form.field("countedCash")}
            />
            {products.map((item) => (
              <Field
                key={item.id}
                label={item.name + " counted units"}
                type="number"
                min={0}
                step="1"
                hint={item.expected + " units expected"}
                {...form.field(item.id)}
              />
            ))}
            <Field
              label="Reconciliation note"
              required={false}
              {...form.field("note")}
            />
            <Field
              label="Settlement action"
              options={
                route.status === "Complete"
                  ? ["Save for review", "Close settlement"]
                  : ["Save for review"]
              }
              {...form.field("action")}
            />
          </div>
          {route.status !== "Complete" && (
            <p className="muted">
              Complete the route before closing its settlement.{" "}
              <Jump to="routes-visits">Routes & visits</Jump>
            </p>
          )}
        </Form>
      )}
    </Modal>
  );
}

export default function Settlements({ db, commit }) {
  const [open, setOpen] = useState(null);
  const row = byId(db.settlements, open);
  return (
    <>
      <PageHead
        title="Settlements"
        description="Match counted cash and van stock with expected amounts before closing a route."
      />
      <Summary
        items={[
          [
            "Open settlements",
            db.settlements.filter((row) => row.status !== "Closed").length,
          ],
          [
            "Closed settlements",
            db.settlements.filter((row) => row.status === "Closed").length,
          ],
          [
            "Expected route cash",
            money(
              sum(
                db.settlements,
                (row) => row.expectedCash ?? cashForRoute(db, row.routeId),
              ),
            ),
          ],
        ]}
      />
      <Records
        title="Route settlements"
        icon={ClipboardCheck}
        rows={db.settlements}
        statuses={["Pending", "Needs review", "Closed"]}
        onOpen={(row) => setOpen(row.id)}
        searchText={(row) =>
          [row.id, row.van, routeName(db, row.routeId), row.status].join(" ")
        }
        empty={{
          title: "No route settlements",
          description: "Complete a route to create its settlement.",
        }}
        columns={[
          [
            "Settlement",
            (row) => <Record title={row.id} detail={dateLabel(row.date)} />,
          ],
          ["Route", (row) => routeName(db, row.routeId)],
          ["Van", (row) => "Van " + row.van],
          [
            "Expected cash",
            (row) =>
              money(
                row.status === "Closed"
                  ? row.expectedCash
                  : cashForRoute(db, row.routeId),
              ),
          ],
          [
            "Counted cash",
            (row) =>
              row.countedCash === undefined ? "—" : money(row.countedCash),
          ],
          [
            "Status",
            (row) => <Status key="settlement-status">{row.status}</Status>,
          ],
        ]}
      />
      {row && (
        <SettlementDetail
          db={db}
          commit={commit}
          close={() => setOpen(null)}
          row={row}
        />
      )}
    </>
  );
}
