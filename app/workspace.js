import { groups, money, routes as mapRoutes } from "./demo";

export const menuItems = groups.flatMap((group) => group.items);
export const slug = (name) =>
  name.toLowerCase().replaceAll(" & ", "-").replaceAll(" ", "-");
export const moduleKeys = menuItems
  .slice(1)
  .filter(([name]) => name !== "Users & roles")
  .map(([name]) => slug(name));
export const paymentMethods = ["Cash", "UPI", "Bank transfer", "Card"];
export const idFor = (rows, prefix) =>
  prefix +
  String(
    Math.max(0, ...rows.map((row) => Number(row.id.split("-").at(-1)) || 0)) +
      1,
  ).padStart(3, "0");
export const byId = (rows, id) => rows.find((row) => row.id === id);
export const replace = (rows, row) =>
  rows.some((entry) => entry.id === row.id)
    ? rows.map((entry) => (entry.id === row.id ? row : entry))
    : [...rows, row];
export const sum = (rows, value) =>
  rows.reduce((total, row) => total + value(row), 0);
export const dateLabel = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value + "T00:00:00Z"))
    : "—";

const businessDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function demoBusinessDate(now = new Date()) {
  const parts = Object.fromEntries(
    businessDateFormatter.formatToParts(now).map(({ type, value }) => [
      type,
      value,
    ]),
  );
  return [parts.year, parts.month, parts.day].join("-");
}

export function addDays(date, days) {
  const result = new Date(date + "T00:00:00Z");
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function seedWorkspace(date = demoBusinessDate()) {
  const shared = [
    {
      id: "03",
      registration: "KA 03 MJ 2104",
      model: "Tata Ace Gold",
      capacity: 380,
      status: "Available",
    },
    {
      id: "07",
      registration: "KA 05 MH 1707",
      model: "Mahindra Jeeto",
      capacity: 420,
      status: "Available",
    },
    {
      id: "12",
      registration: "KA 01 NL 4012",
      model: "Ashok Leyland Dost",
      capacity: 460,
      status: "Available",
    },
    {
      id: "15",
      registration: "KA 04 MK 4015",
      model: "Tata Intra V10",
      capacity: 450,
      status: "Maintenance",
    },
  ];
  return {
    settings: {
      name: "UnifiedFleet",
      depot: "Bengaluru depot",
      address: "Domlur, Bengaluru, Karnataka",
      date,
    },
    people: [
      {
        id: "EMP-001",
        name: "Arjun Rao",
        role: "Van seller",
        phone: "9845012103",
        status: "Active",
      },
      {
        id: "EMP-002",
        name: "Diya Shah",
        role: "Driver & seller",
        phone: "9845012107",
        status: "Active",
      },
      {
        id: "EMP-003",
        name: "Mira Nair",
        role: "Van seller",
        phone: "9845012112",
        status: "Active",
      },
    ],
    vans: shared,
    routes: mapRoutes.map((r, i) => ({
      id: r.id,
      name: r.name,
      van: r.van,
      sellerId: "EMP-00" + (i + 1),
      date,
      stops: r.stops,
      done: r.done,
      status: i === 2 ? "Complete" : "On route",
      visits: [
        {
          id: "VIS-001",
          customerId: "CUS-00" + (i + 1),
          outcome: i === 2 ? "Completed" : "Planned",
        },
        ...(i === 0
          ? [
              { id: "VIS-002", customerId: "CUS-004", outcome: "Planned" },
              { id: "VIS-003", customerId: "CUS-005", outcome: "Planned" },
            ]
          : []),
      ],
    })),
    products: [
      {
        id: "PRD-001",
        sku: "BEV-101",
        name: "Mineral water",
        unit: "Case",
        price: 240,
        status: "Active",
      },
      {
        id: "PRD-002",
        sku: "BEV-204",
        name: "Mango juice",
        unit: "Case",
        price: 400,
        status: "Active",
      },
      {
        id: "PRD-003",
        sku: "BEV-310",
        name: "Sparkling water",
        unit: "Case",
        price: 353,
        status: "Active",
      },
      {
        id: "PRD-004",
        sku: "SNK-122",
        name: "Banana chips",
        unit: "Carton",
        price: 560,
        status: "Active",
      },
    ],
    lots: [
      {
        id: "LOT-001",
        productId: "PRD-001",
        batch: "MW-2611",
        quantity: 400,
        expiry: addDays(date, 171),
      },
      {
        id: "LOT-002",
        productId: "PRD-002",
        batch: "MJ-2610",
        quantity: 180,
        expiry: addDays(date, 54),
      },
      {
        id: "LOT-003",
        productId: "PRD-003",
        batch: "SW-2609",
        quantity: 96,
        expiry: addDays(date, 107),
      },
      {
        id: "LOT-004",
        productId: "PRD-004",
        batch: "BC-2610",
        quantity: 24,
        expiry: addDays(date, 21),
      },
    ],
    stock: [
      { van: "03", productId: "PRD-001", quantity: 36 },
      { van: "03", productId: "PRD-002", quantity: 24 },
      { van: "07", productId: "PRD-001", quantity: 48 },
      { van: "07", productId: "PRD-002", quantity: 25 },
      { van: "12", productId: "PRD-003", quantity: 28 },
    ],
    loads: [
      {
        id: "LOD-000",
        van: "03",
        lotId: "LOT-001",
        productId: "PRD-001",
        dispatch: 20,
        date,
        status: "In transit",
      },
      {
        id: "LOD-001",
        van: "03",
        lotId: "LOT-002",
        productId: "PRD-002",
        dispatch: 16,
        received: 16,
        date,
        status: "Confirmed",
      },
    ],
    customers: [
      {
        id: "CUS-001",
        name: "Malabar Stores",
        area: "Indiranagar",
        contact: "Nikhil Thomas",
        phone: "9845023101",
        limit: 30000,
        term: 14,
        status: "Active",
      },
      {
        id: "CUS-002",
        name: "Lakeview Provisions",
        area: "Ulsoor",
        contact: "Sana Ahmed",
        phone: "9845023102",
        limit: 50000,
        term: 14,
        status: "Active",
      },
      {
        id: "CUS-003",
        name: "Domlur Fresh Mart",
        area: "Domlur",
        contact: "Kiran Patel",
        phone: "9845023103",
        limit: 75000,
        term: 14,
        status: "Active",
      },
      {
        id: "CUS-004",
        name: "Cedar Corner Store",
        area: "Indiranagar",
        contact: "Anita Desai",
        phone: "9845023104",
        limit: 18000,
        term: 7,
        status: "Active",
      },
      {
        id: "CUS-005",
        name: "Parkside Grocers",
        area: "HAL 2nd Stage",
        contact: "Rohan Sen",
        phone: "9845023105",
        limit: 24000,
        term: 14,
        status: "Active",
      },
    ],
    invoices: [
      {
        id: "INV-001",
        customerId: "CUS-001",
        routeId: "R01",
        van: "03",
        date,
        due: date,
        lines: [
          {
            productId: "PRD-001",
            name: "Mineral water",
            qty: 220,
            price: 240,
            discount: 0,
          },
        ],
        total: 52800,
      },
      {
        id: "INV-002",
        customerId: "CUS-002",
        routeId: "R02",
        van: "07",
        date,
        due: addDays(date, 14),
        lines: [
          {
            productId: "PRD-002",
            name: "Mango juice",
            qty: 91,
            price: 400,
            discount: 0,
          },
        ],
        total: 36400,
      },
      {
        id: "INV-003",
        customerId: "CUS-003",
        routeId: "R03",
        van: "12",
        date,
        due: addDays(date, 14),
        lines: [
          {
            productId: "PRD-003",
            name: "Sparkling water",
            qty: 100,
            price: 353,
            discount: 0,
          },
        ],
        total: 35300,
      },
    ],
    receipts: [
      {
        id: "REC-001",
        invoiceId: "INV-001",
        routeId: "R01",
        method: "UPI",
        amount: 52800,
        date,
      },
      {
        id: "REC-002",
        invoiceId: "INV-002",
        routeId: "R02",
        method: "Cash",
        amount: 34800,
        date,
      },
      {
        id: "REC-003",
        invoiceId: "INV-003",
        routeId: "R03",
        method: "Cash",
        amount: 10600,
        date,
      },
    ],
    returns: [],
    movements: [],
    settlements: [
      {
        id: "SET-001",
        routeId: "R02",
        van: "07",
        date,
        status: "Needs review",
        countedCash: 33600,
        expectedCash: 34800,
        note: "Short cash at first count.",
      },
      {
        id: "SET-002",
        routeId: "R03",
        van: "12",
        date,
        status: "Pending",
      },
    ],
    users: [
      {
        id: "USR-001",
        name: "A. Mehta",
        email: "admin@unifiedfleet.example",
        role: "Super Admin",
        status: "Active",
        permissions: moduleKeys,
      },
    ],
    whatsapp: {
      enabled: true,
      phone: "+919900001234",
      time: "18:30",
      alerts: true,
      messages: [],
    },
  };
}

export const productName = (db, id) =>
  byId(db.products, id)?.name ?? "Archived product";
export const customerName = (db, id) =>
  byId(db.customers, id)?.name ?? "Unknown customer";
export const routeName = (db, id) => byId(db.routes, id)?.name ?? "Unassigned";
export const stockOf = (db, van, productId) =>
  db.stock.find((item) => item.van === van && item.productId === productId)
    ?.quantity ?? 0;
export function adjustVan(db, van, productId, difference) {
  const exists = db.stock.some(
    (item) => item.van === van && item.productId === productId,
  );
  return exists
    ? db.stock.map((item) =>
        item.van === van && item.productId === productId
          ? { ...item, quantity: item.quantity + difference }
          : item,
      )
    : [...db.stock, { van, productId, quantity: difference }];
}
export const paid = (db, invoiceId) =>
  sum(
    db.receipts.filter((row) => row.invoiceId === invoiceId),
    (row) => row.amount,
  );
export const credited = (db, invoiceId) =>
  sum(
    db.returns.filter((row) => row.invoiceId === invoiceId),
    (row) => row.credit,
  );
export const balance = (db, invoice) =>
  Math.max(0, invoice.total - paid(db, invoice.id) - credited(db, invoice.id));
export const customerDebt = (db, id) =>
  sum(
    db.invoices.filter((invoice) => invoice.customerId === id),
    (invoice) => balance(db, invoice),
  );
export const invoiceStatus = (db, row) =>
  !balance(db, row)
    ? "Paid"
    : row.due < db.settings.date
      ? "Overdue"
      : paid(db, row.id)
        ? "Part paid"
        : "Open";
export const cashForRoute = (db, id) =>
  sum(
    db.receipts.filter(
      (receipt) => receipt.routeId === id && receipt.method === "Cash",
    ),
    (receipt) => receipt.amount,
  );
export const isSettled = (db, id) =>
  db.settlements.some((row) => row.routeId === id && row.status === "Closed");
export const currentRoute = (db, van) =>
  db.routes.find(
    (row) =>
      row.van === van &&
      row.date === db.settings.date &&
      row.status === "On route" &&
      !isSettled(db, row.id),
  );
export const activeLoads = (db, van) =>
  db.loads.filter((row) => row.van === van && row.status === "In transit");
export const vanUnits = (db, van) =>
  sum(
    db.stock.filter((row) => row.van === van),
    (row) => row.quantity,
  );
export const warehouseUnits = (db, productId) =>
  sum(
    db.lots.filter((lot) => lot.productId === productId),
    (lot) => lot.quantity,
  );

export function report(db, filter = () => true) {
  const invoices = db.invoices.filter(filter);
  const receipts = db.receipts.filter(filter);
  const returns = db.returns.filter(filter);
  return {
    sales:
      sum(invoices, (row) => row.total) - sum(returns, (row) => row.credit),
    collected: sum(receipts, (row) => row.amount),
    outstanding: sum(invoices, (row) => balance(db, row)),
    count: invoices.length,
  };
}

export function csv(name, headings, rows) {
  const quote = (value) => {
    const text = String(value ?? "");
    const safe =
      typeof value === "string" && /^[=+\-@\t\r]/.test(text)
        ? "'" + text
        : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const file = new Blob(
    [
      "\uFEFF" +
        [headings, ...rows].map((row) => row.map(quote).join(",")).join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const lineTotal = (line) =>
  Math.round((line.qty * line.price * (100 - line.discount)) / 100);
export const describeInvoice = (db, row) =>
  row.id +
  " · " +
  customerName(db, row.customerId) +
  " · " +
  money(balance(db, row));
