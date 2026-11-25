import Directory from "./Directory";
import Routes from "./Routes";
import { Loading, VanInventory, Warehouse } from "./Inventory";
import { Collections, Invoices, Returns } from "./Sales";
import Settlements from "./Settlements";
import { Analytics, WhatsApp } from "./Insights";
import { Settings, Users } from "./Admin";

const directories = {
  vehicles: "vehicles",
  "field-team": "people",
  "products-pricing": "products",
  "customers-credit": "customers",
};
const pages = {
  "routes-visits": Routes,
  "warehouse-stock": Warehouse,
  "van-loading": Loading,
  "van-inventory": VanInventory,
  "sales-invoices": Invoices,
  collections: Collections,
  "returns-damages": Returns,
  settlements: Settlements,
  "analytics-reports": Analytics,
  "whatsapp-reporting": WhatsApp,
  "users-roles": Users,
  settings: Settings,
};

export default function Module({ page, ...props }) {
  const Page = pages[page];
  return Page ? (
    <Page {...props} />
  ) : (
    <Directory type={directories[page]} {...props} />
  );
}
