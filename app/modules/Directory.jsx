import { useState } from "react";
import { Boxes, ContactRound, Plus, Truck, UsersRound } from "lucide-react";
import {
  Action,
  Details,
  Field,
  Form,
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
  byId,
  currentRoute,
  customerDebt,
  idFor,
  replace,
  sum,
  vanUnits,
  warehouseUnits,
} from "../workspace";

const activeChoices = ["Active", "Inactive"];
const catalog = {
  vehicles: {
    title: "Vehicles",
    description: "Manage fleet availability, registration and load capacity.",
    list: "Fleet register",
    label: "vehicle",
    icon: Truck,
    prefix: "",
    fields: [
      ["registration", "Registration"],
      ["model", "Vehicle model"],
      [
        "capacity",
        "Capacity in selling units",
        { type: "number", min: 1, step: 1 },
      ],
      [
        "status",
        "Availability",
        { options: ["Available", "Maintenance", "Inactive"] },
      ],
    ],
    defaults: { status: "Available", capacity: "" },
    columns: (db) => [
      [
        "Vehicle",
        (row) => <Record title={"Van " + row.id} detail={row.registration} />,
      ],
      ["Model", (row) => row.model],
      ["Capacity", (row) => row.capacity + " units"],
      ["Current route", (row) => currentRoute(db, row.id)?.name ?? "—"],
      ["Status", (row) => <Status>{row.status}</Status>],
    ],
    summary: (db) => [
      ["Vehicles", db.vans.length],
      ["On route", db.vans.filter((row) => currentRoute(db, row.id)).length],
      [
        "In maintenance",
        db.vans.filter((row) => row.status === "Maintenance").length,
      ],
    ],
    validate: (db, row) => {
      if (row.status !== "Available" && currentRoute(db, row.id))
        throw new Error(
          "Complete the active route before changing this van’s availability.",
        );
      if (
        row.capacity <
        vanUnits(db, row.id) +
          sum(
            db.loads.filter(
              (load) => load.van === row.id && load.status === "In transit",
            ),
            (load) => load.dispatch,
          )
      )
        throw new Error(
          "Capacity is below stock already on or headed to this van.",
        );
    },
  },
  people: {
    title: "Field team",
    description: "Maintain seller and driver details for route assignment.",
    list: "Field roster",
    label: "team member",
    icon: ContactRound,
    prefix: "EMP-",
    fields: [
      ["name", "Full name"],
      [
        "role",
        "Field role",
        { options: ["Van seller", "Driver", "Driver & seller", "Storekeeper"] },
      ],
      ["phone", "Phone", { type: "tel" }],
      ["status", "Status", { options: activeChoices }],
    ],
    defaults: { status: "Active", role: "Van seller" },
    columns: (db) => [
      ["Team member", (row) => <Record title={row.name} detail={row.id} />],
      ["Role", (row) => row.role],
      ["Phone", (row) => row.phone],
      [
        "Current route",
        (row) =>
          db.routes.find(
            (entry) =>
              entry.sellerId === row.id &&
              entry.status === "On route" &&
              entry.date === db.settings.date,
          )?.name ?? "—",
      ],
      ["Status", (row) => <Status>{row.status}</Status>],
    ],
    summary: (db) => [
      ["Team members", db.people.length],
      ["Active", db.people.filter((row) => row.status === "Active").length],
      [
        "On route",
        db.routes.filter(
          (row) => row.status === "On route" && row.date === db.settings.date,
        ).length,
      ],
    ],
    validate: (db, row) => {
      if (
        (row.status !== "Active" || !row.role.includes("seller")) &&
        db.routes.some(
          (route) =>
            route.sellerId === row.id &&
            ["Planned", "On route"].includes(route.status),
        )
      )
        throw new Error(
          "Reassign this person’s open routes before changing eligibility.",
        );
    },
  },
  products: {
    title: "Products & pricing",
    description:
      "Manage selling units, SKU codes and prices used for new invoices.",
    list: "Product catalog",
    label: "product",
    icon: Boxes,
    prefix: "PRD-",
    fields: [
      ["name", "Product name"],
      ["sku", "SKU"],
      [
        "unit",
        "Selling unit",
        { options: ["Case", "Carton", "Pack", "Piece", "Bottle"] },
      ],
      ["price", "Price per unit (₹)", { type: "number", min: 1, step: 1 }],
      ["status", "Status", { options: activeChoices }],
    ],
    defaults: { unit: "Case", status: "Active" },
    columns: (db) => [
      ["Product", (row) => <Record title={row.name} detail={row.sku} />],
      ["Selling unit", (row) => row.unit],
      ["Price", (row) => money(row.price)],
      ["Warehouse stock", (row) => warehouseUnits(db, row.id)],
      ["Status", (row) => <Status>{row.status}</Status>],
    ],
    summary: (db) => [
      ["Products", db.products.length],
      [
        "Active products",
        db.products.filter((row) => row.status === "Active").length,
      ],
      ["Warehouse units", sum(db.lots, (row) => row.quantity)],
    ],
    validate: (db, row) => {
      const previous = db.products.find((item) => item.id === row.id);
      if (
        previous &&
        previous.unit !== row.unit &&
        (warehouseUnits(db, row.id) ||
          db.stock.some((item) => item.productId === row.id && item.quantity))
      )
        throw new Error("Clear stock before changing the selling unit.");
    },
  },
  customers: {
    title: "Customers & credit",
    description:
      "Manage shops, contact information, payment terms and credit limits.",
    list: "Customer directory",
    label: "customer",
    icon: UsersRound,
    prefix: "CUS-",
    fields: [
      ["name", "Shop name"],
      ["area", "Area"],
      ["contact", "Contact person"],
      ["phone", "Phone", { type: "tel" }],
      ["limit", "Credit limit (₹)", { type: "number", min: 0, step: 1 }],
      [
        "term",
        "Payment terms (days)",
        { type: "number", min: 0, max: 365, step: 1 },
      ],
      ["status", "Status", { options: activeChoices }],
    ],
    defaults: { limit: 0, term: 14, status: "Active" },
    columns: (db) => [
      ["Shop", (row) => <Record title={row.name} detail={row.area} />],
      ["Contact", (row) => <Record title={row.contact} detail={row.phone} />],
      ["Credit limit", (row) => money(row.limit)],
      ["Outstanding", (row) => money(customerDebt(db, row.id))],
      ["Status", (row) => <Status>{row.status}</Status>],
    ],
    summary: (db) => [
      ["Customers", db.customers.length],
      [
        "Outstanding credit",
        money(sum(db.customers, (row) => customerDebt(db, row.id))),
      ],
      ["Credit accounts", db.customers.filter((row) => row.limit > 0).length],
    ],
  },
};

function DirectoryForm({ definition, type, row, db, commit, close }) {
  const form = useForm(row ?? definition.defaults, (values) => {
    const id =
      row?.id ??
      (type === "vehicles"
        ? String(Math.max(0, ...db.vans.map((v) => Number(v.id))) + 1).padStart(
            2,
            "0",
          )
        : idFor(db[type], definition.prefix));
    const record = { id };
    for (const [key, label, props] of definition.fields) {
      const value =
        typeof values[key] === "string" ? values[key].trim() : values[key];
      if (value === undefined || value === "")
        throw new Error("Enter " + label.toLowerCase() + ".");
      record[key] = props?.type === "number" ? Number(value) : value;
    }
    const unique =
      type === "vehicles" ? "registration" : type === "products" ? "sku" : null;
    if (
      unique &&
      db[type === "vehicles" ? "vans" : type].some(
        (item) =>
          item.id !== id &&
          item[unique].toLowerCase() === record[unique].toLowerCase(),
      )
    )
      throw new Error("That " + unique + " is already registered.");
    definition.validate?.(db, record);
    const key = type === "vehicles" ? "vans" : type;
    commit(
      { ...db, [key]: replace(db[key], record) },
      row ? "Changes saved." : "Record added.",
    );
    close();
  });
  return (
    <Modal
      title={(row ? "Edit " : "Add ") + definition.label}
      description={row?.name ?? (row ? "Van " + row.id : undefined)}
      close={close}
    >
      <Form
        error={form.error}
        submit={form.submit}
        cancel={close}
        verb={row ? "Save changes" : "Add " + definition.label}
      >
        <div className="admin-field-grid">
          {definition.fields.map(([key, label, props]) => (
            <Field key={key} label={label} {...props} {...form.field(key)} />
          ))}
        </div>
        {type === "customers" && row && (
          <Details
            items={[
              ["Open credit", money(customerDebt(db, row.id))],
              [
                "Available credit",
                money(Math.max(0, row.limit - customerDebt(db, row.id))),
              ],
            ]}
          />
        )}
      </Form>
    </Modal>
  );
}

export default function Directory({ type, db, commit, initialId }) {
  const definition = catalog[type],
    key = type === "vehicles" ? "vans" : type;
  const [editing, setEditing] = useState(
    () => byId(db[key], initialId) ?? null,
  );
  return (
    <>
      <PageHead
        title={definition.title}
        description={definition.description}
        action={
          <Action tone="primary" icon={Plus} onClick={() => setEditing("new")}>
            Add {definition.label}
          </Action>
        }
      />
      <Summary items={definition.summary(db)} />
      <Records
        title={definition.list}
        icon={definition.icon}
        rows={db[key]}
        columns={definition.columns(db)}
        statuses={definition.fields.at(-1)[2].options}
        onOpen={setEditing}
        getName={(row) => row.name ?? "Van " + row.id}
      />
      {editing && (
        <DirectoryForm
          definition={definition}
          type={type}
          row={editing === "new" ? null : editing}
          db={db}
          commit={commit}
          close={() => setEditing(null)}
        />
      )}
    </>
  );
}
