import {
  LayoutDashboard,
  Route,
  Truck,
  PackageOpen,
  Warehouse,
  Boxes,
  Tags,
  UsersRound,
  ReceiptText,
  Wallet,
  RotateCcw,
  ClipboardCheck,
  ChartNoAxesCombined,
  MessageCircle,
  ShieldCheck,
  Settings2,
  ContactRound,
} from "lucide-react";

export const groups = [
  {
    name: "Workspace",
    items: [
      [
        "Fleet overview",
        LayoutDashboard,
        "Daily operations across your depot.",
      ],
      [
        "Routes & visits",
        Route,
        "Plan delivery stops and follow each van’s progress.",
      ],
      ["Vehicles", Truck, "View van assignments, availability and capacity."],
      [
        "Field team",
        ContactRound,
        "Assign sellers and drivers to vans and routes.",
      ],
    ],
  },
  {
    name: "Inventory",
    items: [
      ["Warehouse stock", Warehouse, "View stock by depot, batch and unit."],
      [
        "Van loading",
        PackageOpen,
        "Prepare loads and confirm stock handovers.",
      ],
      ["Van inventory", Boxes, "Track the quantities each van carries."],
      [
        "Products & pricing",
        Tags,
        "Manage products, selling units, prices and discounts.",
      ],
    ],
  },
  {
    name: "Sales & finance",
    items: [
      [
        "Customers & credit",
        UsersRound,
        "View shops, credit limits and outstanding balances.",
      ],
      [
        "Sales & invoices",
        ReceiptText,
        "Review van sales and customer invoices.",
      ],
      [
        "Collections",
        Wallet,
        "Track cash, digital receipts and invoice payments.",
      ],
      [
        "Returns & damages",
        RotateCcw,
        "Record returned items, damaged stock and credit notes.",
      ],
      [
        "Settlements",
        ClipboardCheck,
        "Reconcile cash and stock at the end of a route.",
      ],
    ],
  },
  {
    name: "Insights & admin",
    items: [
      [
        "Analytics & reports",
        ChartNoAxesCombined,
        "Explore sales, collections and route performance.",
      ],
      [
        "WhatsApp reporting",
        MessageCircle,
        "Preview daily briefs and answers to business questions.",
      ],
      [
        "Users & roles",
        ShieldCheck,
        "Manage workspace users and their access.",
      ],
      [
        "Settings",
        Settings2,
        "Configure depot details and workspace preferences.",
      ],
    ],
  },
];
export const routes = [
  {
    id: "R01",
    name: "Indiranagar",
    van: "03",
    seller: "Arjun Rao",
    done: 10,
    stops: 14,
    sales: 52800,
    color: "var(--mint)",
    path: "M169 181 197 174 214 136 265 143 292 111 345 116 367 87 405 101 447 87 478 100",
    pin: [345, 116],
  },
  {
    id: "R02",
    name: "Ulsoor",
    van: "07",
    seller: "Diya Shah",
    done: 8,
    stops: 12,
    sales: 36400,
    color: "var(--violet)",
    path: "M169 181 147 158 106 161 92 127 104 99 141 83 127 56 173 44 200 58",
    pin: [104, 99],
  },
  {
    id: "R03",
    name: "Domlur",
    van: "12",
    seller: "Mira Nair",
    done: 10,
    stops: 10,
    sales: 35300,
    color: "var(--blue)",
    path: "M169 181 203 200 244 184 275 209 317 190 349 202 384 183 427 203 470 186",
    pin: [384, 183],
  },
];
export const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
export const themes = {
  default: "Default",
  midnight: "Midnight",
  light: "Light",
  glass: "Liquid Glass",
};
