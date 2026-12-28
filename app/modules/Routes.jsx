import { useState } from "react";
import { ArrowRight, MapPin, Plus, Route, Truck } from "lucide-react";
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
import { BoardToolbar, DispatchBoard } from "../components/DispatchBoard";
import { initials } from "../components/CommandShell";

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

function transitionRoute(db, row, status, commit) {
  if (
    status === "On route" &&
    (row.date !== db.settings.date ||
      byId(db.vans, row.van)?.status !== "Available" ||
      byId(db.people, row.sellerId)?.status !== "Active")
  ) {
    throw new Error(
      "Use the active business date and confirm the van and seller are available.",
    );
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
    throw new Error(
      "Close the van’s previous settlement and check that the seller is free.",
    );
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
  return commit(
    { ...db, routes: replace(db.routes, { ...row, status }), settlements },
    status === "Complete"
      ? "Route completed. Settlement is ready."
      : "Route started.",
  );
}

function RouteDetail({ row, db, commit, close, edit }) {
  const [customer, setCustomer] = useState("");
  const [error, setError] = useState("");
  const update = (next, message, settlements = db.settlements) =>
    commit({ ...db, routes: replace(db.routes, next), settlements }, message);
  function transition(status) {
    try {
      setError("");
      transitionRoute(db, row, status, commit);
    } catch (error) {
      setError(error.message);
    }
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
      variant="sheet"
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
              searchable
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

const boardColumns = [
  { label: "Planned", detail: "Waiting to leave the depot", color: "#a06ae6" },
  { label: "On route", detail: "A seller is making visits", color: "#c6f24e" },
  { label: "Complete", detail: "Ready for settlement", color: "#8d9088" },
];

export default function Routes({ db, commit, initialId }) {
  const [dialog, setDialog] = useState(() =>
    initialId ? { id: initialId } : null,
  );
  const [board, setBoard] = useState(true);
  const [query, setQuery] = useState("");
  const [boardError, setBoardError] = useState("");
  const row = dialog?.id ? byId(db.routes, dialog.id) : null;
  const close = () => setDialog(null);
  const matching = db.routes.filter((route) =>
    [
      route.name,
      route.id,
      "Van " + route.van,
      byId(db.people, route.sellerId)?.name,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function canMove(route, status) {
    return (
      (route.status === "Planned" && status === "On route") ||
      (route.status === "On route" && status === "Complete")
    );
  }
  function move(route, status) {
    setBoardError("");
    if (status === "Complete") {
      setDialog({ id: route.id, completion: true });
      return;
    }
    try {
      transitionRoute(db, route, status, commit);
    } catch (error) {
      setBoardError(error.message);
    }
  }
  return (
    <>
      <PageHead
        title="Routes & visits"
        description="Move a route through dispatch or open it to manage customer visits."
        action={
          <Action icon={Plus} tone="primary" onClick={() => setDialog("new")}>
            Plan route
          </Action>
        }
      />
      <BoardToolbar
        query={query}
        onQueryChange={setQuery}
        board={board}
        onViewChange={setBoard}
        label="Find a route or van"
      />
      {boardError && (
        <p className="admin-error" role="alert">
          {boardError}
        </p>
      )}
      {board ? (
        <DispatchBoard
          columns={boardColumns}
          rows={matching}
          stage={(route) => route.status}
          canMove={canMove}
          move={move}
          render={(route) => {
            const seller =
              byId(db.people, route.sellerId)?.name ?? "Unassigned";
            const next = route.status === "Planned" ? "On route" : "Complete";
            return (
              <>
                <div className="dispatch-record-meta">
                  <span>{route.id}</span>
                  <span>{dateLabel(route.date)}</span>
                </div>
                <button
                  type="button"
                  className="dispatch-record-main"
                  onClick={() => setDialog({ id: route.id })}
                  aria-label={"Open " + route.name}
                >
                  <span className="command-avatar">{initials(seller)}</span>
                  <span>
                    <strong>{route.name}</strong>
                    <small>{seller}</small>
                  </span>
                </button>
                <div className="dispatch-record-meta">
                  <span>
                    <Truck size={14} aria-hidden="true" /> Van {route.van}
                  </span>
                  <b>
                    {route.done}/{route.stops} stops
                  </b>
                </div>
                <progress
                  className="dispatch-progress"
                  max={Math.max(1, route.stops)}
                  value={route.done}
                  aria-label={route.name + " stops completed"}
                />
                {canMove(route, next) && (
                  <button
                    type="button"
                    className="command-control command-small"
                    onClick={() => move(route, next)}
                  >
                    {next === "Complete" ? "Complete route" : "Start route"}
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </>
            );
          }}
        />
      ) : (
        <Records
          title="Route schedule"
          icon={Route}
          rows={matching}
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
            [
              "Status",
              (row) => <Status key="route-status">{row.status}</Status>,
            ],
          ]}
        />
      )}
      {dialog?.completion && row && (
        <Modal
          title="Complete route?"
          description={row.name + " · Van " + row.van}
          close={close}
        >
          <Form
            cancel={close}
            verb="Complete route"
            submit={() => {
              if (transitionRoute(db, row, "Complete", commit)) close();
            }}
          >
            <p className="muted">
              Completing the route sends it to settlement.
            </p>
          </Form>
        </Modal>
      )}
      {(dialog === "new" || dialog?.edit) && (
        <RouteForm row={row} db={db} commit={commit} close={close} />
      )}
      {row && !dialog.edit && !dialog.completion && (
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
