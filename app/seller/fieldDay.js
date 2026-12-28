import {
  activeLoads,
  byId,
  cashForRoute,
  idFor,
  isSettled,
  replace,
  stockOf,
  sum,
} from "../workspace";

export function availableRoutes(db, sellerId) {
  return db.routes.filter(
    (row) => row.sellerId === sellerId && row.date === db.settings.date,
  );
}

export function routeStartBlocker(db, route) {
  const van = byId(db.vans, route.van);
  const seller = byId(db.people, route.sellerId);
  if (
    route.status !== "Planned" ||
    van?.status !== "Available" ||
    seller?.status !== "Active"
  ) {
    return "Ask the office to assign an available van and seller before starting.";
  }
  if (activeLoads(db, route.van).length)
    return "Confirm the dispatched stock before starting the route.";
  if (
    db.routes.some(
      (row) =>
        row.id !== route.id &&
        row.status === "On route" &&
        (row.van === route.van || row.sellerId === route.sellerId),
    ) ||
    db.settlements.some(
      (row) =>
        row.routeId !== route.id &&
        row.van === route.van &&
        row.status !== "Closed",
    )
  ) {
    return "Ask the office to close the previous route or settlement first.";
  }
  return null;
}

export function startDay(db, route) {
  const blocker = routeStartBlocker(db, route);
  if (blocker) throw new Error(blocker);
  return {
    ...db,
    routes: replace(db.routes, {
      ...route,
      status: "On route",
      startedAt: new Date().toISOString(),
    }),
  };
}

export function addStop(db, route, customerId) {
  if (
    route.status !== "On route" ||
    !customerId ||
    byId(db.customers, customerId)?.status !== "Active"
  )
    throw new Error("Choose an active shop while the route is open.");
  if (route.visits.some((visit) => visit.customerId === customerId))
    throw new Error("This shop is already on the route.");
  const planned = route.visits.filter((visit) =>
    ["Planned", "Checked in"].includes(visit.outcome),
  ).length;
  return {
    ...db,
    routes: replace(db.routes, {
      ...route,
      stops: Math.max(route.stops, route.done + planned + 1),
      visits: [
        ...route.visits,
        {
          id: idFor(route.visits, "VIS-"),
          customerId,
          outcome: "Planned",
          extra: true,
        },
      ],
    }),
  };
}

export function updateVisit(db, route, visit, outcome, note = "") {
  if (
    route.status !== "On route" ||
    !["Planned", "Checked in"].includes(visit.outcome)
  )
    throw new Error("This visit is already closed or the route is inactive.");
  if (outcome === "Completed" && route.done >= route.stops)
    throw new Error("Ask the office to increase this route’s planned stops.");
  if (outcome === "Completed" && visit.outcome !== "Checked in")
    throw new Error("Check in before completing the visit.");
  if (outcome === "Missed" && !note.trim())
    throw new Error("Add a reason for the missed visit.");
  const now = new Date().toISOString();
  const record = {
    ...visit,
    outcome,
    ...(outcome === "Checked in"
      ? { checkedInAt: now }
      : { finishedAt: now, note: note.trim() }),
  };
  return {
    ...db,
    routes: replace(db.routes, {
      ...route,
      done: route.done + Number(outcome === "Completed"),
      visits: replace(route.visits, record),
    }),
  };
}

export function submitHandover(db, route, { cash, stock, note, acknowledged }) {
  if (isSettled(db, route.id))
    throw new Error("This settlement has already been closed.");
  const prior = db.settlements.find((item) => item.routeId === route.id);
  if (prior?.sellerSubmission)
    throw new Error("The handover was already submitted.");
  if (route.status === "Planned")
    throw new Error("Start the route before submitting the handover.");
  if (activeLoads(db, route.van).length)
    throw new Error(
      "Confirm the remaining stock handover before closing the day.",
    );
  const openVisits = route.visits.filter((visit) =>
    ["Planned", "Checked in"].includes(visit.outcome),
  );
  if (openVisits.length && (!acknowledged || !note.trim()))
    throw new Error("Confirm the unvisited stops and add a handover note.");
  if (
    !Number.isSafeInteger(cash) ||
    cash < 0 ||
    stock.some((row) => !Number.isSafeInteger(row.counted) || row.counted < 0)
  )
    throw new Error("Enter non-negative whole numbers for every count.");
  const expectedCash = cashForRoute(db, route.id);
  const cashVariance = cash - expectedCash;
  if (
    (cashVariance || stock.some((item) => item.counted !== item.expected)) &&
    !note.trim()
  )
    throw new Error(
      "Explain the cash or stock difference in the handover note.",
    );
  const submittedAt = new Date().toISOString();
  const handover = {
    countedCash: cash,
    expectedCash,
    cashVariance,
    stock,
    note: note.trim(),
    submittedAt,
    sellerId: route.sellerId,
  };
  const settlement = {
    ...prior,
    ...handover,
    id: prior?.id ?? idFor(db.settlements, "SET-"),
    status: "Needs review",
    date: route.date,
    routeId: route.id,
    van: route.van,
    sellerSubmission: handover,
  };
  const visits = route.visits.map((visit) =>
    openVisits.includes(visit)
      ? {
          ...visit,
          outcome: "Missed",
          finishedAt: submittedAt,
          note: note.trim(),
        }
      : visit,
  );
  return {
    ...db,
    routes: replace(db.routes, { ...route, status: "Complete", visits }),
    settlements: replace(db.settlements, settlement),
  };
}

export function repeatOrder(db, customerId, van) {
  const last = db.invoices
    .filter(
      (row) => row.customerId === customerId && row.date <= db.settings.date,
    )
    .sort(
      (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
    )[0];
  if (!last) return null;
  const productIds = [...new Set(last.lines.map((line) => line.productId))];
  const items = productIds.map((id) => {
    const product = byId(db.products, id);
    const previous = sum(
      last.lines.filter((line) => line.productId === id),
      (line) => line.qty,
    );
    const available = product?.status === "Active" ? stockOf(db, van, id) : 0;
    return {
      id,
      name: product?.name ?? "Unavailable product",
      previous,
      quantity: Math.min(previous, available),
    };
  });
  return { invoice: last, items };
}

const draftKey = "unifiedfleet-seller-drafts";
export function readDraft(routeId) {
  try {
    return JSON.parse(localStorage.getItem(draftKey) ?? "{}")[routeId] ?? null;
  } catch {
    return null;
  }
}
export function writeDraft(routeId, draft) {
  try {
    const drafts = JSON.parse(localStorage.getItem(draftKey) ?? "{}");
    if (draft) drafts[routeId] = draft;
    else delete drafts[routeId];
    localStorage.setItem(draftKey, JSON.stringify(drafts));
    return true;
  } catch {
    return false;
  }
}
