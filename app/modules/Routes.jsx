import { useState } from "react";
import { MapPin, Plus, Route } from "lucide-react";
import {
  Action,
  Field,
  Form,
  Jump,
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
import { byId, customerName, dateLabel, idFor, replace } from "../workspace";

const newRoute = {
  name: "",
  van: "",
  sellerId: "",
  date: "",
  stops: 1,
  status: "Planned",
  done: 0,
  visits: [],
};

function RouteForm({ row, db, commit, close }) {
  const form = useForm(
    row ?? { ...newRoute, date: db.settings.date },
    (values) => {
      const name = values.name.trim(),
        stops = Number(values.stops);
      if (!name || !values.van || !values.sellerId)
        throw new Error("Enter a route name and choose a van and seller.");
      if (stops < Math.max(values.done, values.visits.length))
        throw new Error(
          "Planned stops cannot be lower than the recorded stops.",
        );
      if (
        db.routes.some(
          (item) =>
            item.id !== row?.id &&
            item.date === values.date &&
            item.status !== "Complete" &&
            (item.van === values.van || item.sellerId === values.sellerId),
        )
      )
        throw new Error(
          "That van or seller already has an open route on this date.",
        );
      commit(
        {
          ...db,
          routes: replace(db.routes, {
            ...values,
            name,
            stops,
            id: row?.id ?? idFor(db.routes, "RTE-"),
          }),
        },
        row ? "Route updated." : "Route planned.",
      );
      close();
    },
  );
  return (
    <Modal
      title={row ? "Edit route" : "Plan route"}
      description="Assign a selling van and a field seller for the route date."
      close={close}
    >
      <Form
        submit={form.submit}
        error={form.error}
        cancel={close}
        verb={row ? "Save route" : "Create route"}
      >
        <div className="admin-field-grid">
          <Field label="Route name" {...form.field("name")} />
          <Field label="Route date" type="date" {...form.field("date")} />
          <Field
            label="Van"
            options={optionRows(
              db.vans.filter(
                (v) => v.status === "Available" || v.id === row?.van,
              ),
              (v) => "Van " + v.id + " · " + v.registration,
            )}
            {...form.field("van")}
          />
          <Field
            label="Seller"
            options={optionRows(
              db.people.filter(
                (p) =>
                  (p.status === "Active" && p.role.includes("seller")) ||
                  p.id === row?.sellerId,
              ),
              (p) => p.name,
            )}
            {...form.field("sellerId")}
          />
          <Field
            label="Planned stops"
            type="number"
            min="1"
            step="1"
            {...form.field("stops")}
          />
        </div>
      </Form>
    </Modal>
  );
}

function RouteDetail({ row, db, commit, close, edit }) {
  const [customer, setCustomer] = useState("");
  const [error, setError] = useState("");
  const update = (next, message, settlements = db.settlements) =>
    commit({ ...db, routes: replace(db.routes, next), settlements }, message);
  function transition(status) {
    if (
      status === "On route" &&
      (row.date !== db.settings.date ||
        byId(db.vans, row.van)?.status !== "Available" ||
        byId(db.people, row.sellerId)?.status !== "Active")
    ) {
      setError(
        "Use the active business date and confirm the van and seller are available.",
      );
      return;
    }
    if (
      status === "On route" &&
      (db.routes.some(
        (item) =>
          item.id !== row.id &&
          item.status === "On route" &&
          (item.van === row.van || item.sellerId === row.sellerId),
      ) ||
        db.settlements.some(
          (item) =>
            item.routeId !== row.id &&
            item.van === row.van &&
            item.status !== "Closed",
        ))
    ) {
      setError(
        "Close the van’s previous settlement and check that the seller is free.",
      );
      return;
    }
    const settlements =
      status === "Complete" &&
      !db.settlements.some((item) => item.routeId === row.id)
        ? [
            ...db.settlements,
            {
              id: idFor(db.settlements, "SET-"),
              routeId: row.id,
              van: row.van,
              date: row.date,
              status: "Pending",
            },
          ]
        : db.settlements;
    setError("");
    update(
      { ...row, status },
      status === "Complete"
        ? "Route completed. Settlement is ready."
        : "Route started.",
      settlements,
    );
  }
  function visitOutcome(id, outcome) {
    const target = byId(row.visits, id);
    const change =
      Number(outcome === "Completed") - Number(target.outcome === "Completed");
    if (row.done + change > row.stops) {
      setError("Increase planned stops before recording another completion.");
      return;
    }
    setError("");
    update(
      {
        ...row,
        done: row.done + change,
        visits: replace(row.visits, { ...target, outcome }),
      },
      "Visit updated.",
    );
  }
  return (
    <Modal
      title={row.name}
      description={"Van " + row.van + " · " + dateLabel(row.date)}
      close={close}
    >
      <div className="admin-form-body">
        <Summary
          items={[
            ["Route status", <Status key="route-status">{row.status}</Status>],
            ["Stops completed", row.done + " / " + row.stops],
            ["Field seller", byId(db.people, row.sellerId)?.name],
          ]}
        />
        <Panel title="Customer visits" icon={MapPin}>
          {row.visits.length ? (
            <div className="admin-stack-list">
              {row.visits.map((visit) => (
                <div key={visit.id}>
                  <strong>{customerName(db, visit.customerId)}</strong>
                  {row.status === "On route" ? (
                    <Field
                      label={
                        "Outcome for " + customerName(db, visit.customerId)
                      }
                      value={visit.outcome}
                      onChange={(value) => visitOutcome(visit.id, value)}
                      options={["Planned", "Checked in", "Completed", "Missed"]}
                    />
                  ) : (
                    <Status>{visit.outcome}</Status>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-padding">Add the first shop on this route.</p>
          )}
        </Panel>
        {row.status !== "Complete" && (
          <div className="inline-form">
            <Field
              label="Add a customer visit"
              value={customer}
              onChange={setCustomer}
              options={optionRows(
                db.customers.filter(
                  (item) =>
                    item.status === "Active" &&
                    !row.visits.some((visit) => visit.customerId === item.id),
                ),
                (item) => item.name,
              )}
            />
            <Action
              disabled={!customer}
              onClick={() => {
                if (row.visits.length >= row.stops) {
                  setError(
                    "Increase the planned stop count before adding another visit.",
                  );
                  return;
                }
                update(
                  {
                    ...row,
                    visits: [
                      ...row.visits,
                      {
                        id: idFor(row.visits, "VIS-"),
                        customerId: customer,
                        outcome: "Planned",
                      },
                    ],
                  },
                  "Customer visit added.",
                );
                setCustomer("");
                setError("");
              }}
            >
              Add visit
            </Action>
          </div>
        )}
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="admin-modal-actions">
        {row.status === "Planned" && (
          <>
            <Action onClick={edit}>Edit route</Action>
            <Action tone="primary" onClick={() => transition("On route")}>
              Start route
            </Action>
          </>
        )}
        {row.status === "On route" && (
          <Action tone="primary" onClick={() => transition("Complete")}>
            Complete route
          </Action>
        )}
        {row.status === "Complete" && (
          <Jump to="settlements">View settlements</Jump>
        )}
      </div>
    </Modal>
  );
}

export default function Routes({ db, commit }) {
  const [dialog, setDialog] = useState(null);
  const row = dialog?.id ? byId(db.routes, dialog.id) : null;
  const close = () => setDialog(null);
  return (
    <>
      <PageHead
        title="Routes & visits"
        description="Plan a route, assign the field team and record customer visits."
        action={
          <Action icon={Plus} tone="primary" onClick={() => setDialog("new")}>
            Plan route
          </Action>
        }
      />
      <Summary
        items={["Planned", "On route", "Complete"].map((status) => [
          status,
          db.routes.filter((row) => row.status === status).length,
        ])}
      />
      <Records
        title="Route schedule"
        icon={Route}
        rows={db.routes}
        statuses={["Planned", "On route", "Complete"]}
        onOpen={(row) => setDialog({ id: row.id })}
        getName={(row) => row.name}
        searchText={(row) =>
          [row.name, row.van, byId(db.people, row.sellerId)?.name].join(" ")
        }
        columns={[
          [
            "Route",
            (row) => <Record title={row.name} detail={dateLabel(row.date)} />,
          ],
          ["Vehicle", (row) => "Van " + row.van],
          ["Seller", (row) => byId(db.people, row.sellerId)?.name],
          ["Stops", (row) => row.done + " / " + row.stops],
          ["Status", (row) => <Status key="route-status">{row.status}</Status>],
        ]}
      />
      {(dialog === "new" || dialog?.edit) && (
        <RouteForm row={row} db={db} commit={commit} close={close} />
      )}
      {row && !dialog.edit && (
        <RouteDetail
          row={row}
          db={db}
          commit={commit}
          close={close}
          edit={() => setDialog({ ...dialog, edit: true })}
        />
      )}
    </>
  );
}
