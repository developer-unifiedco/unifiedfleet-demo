"use client";

import { useSyncExternalStore } from "react";
import { seedWorkspace } from "./workspace";

const storageKey = "unifiedfleet-admin-demo-v1";
const initial = seedWorkspace();
const current = { raw: null, data: initial, memoryOnly: false };
const eventName = "unifiedfleet-workspace";

function snapshot() {
  if (current.memoryOnly) return current.data;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === current.raw) return current.data;
    let candidate;
    try {
      candidate = JSON.parse(raw);
    } catch {}
    current.raw = raw;
    current.data =
      candidate?.users?.length && candidate.settings ? candidate : initial;
  } catch {}
  return current.data;
}

function subscribe(update) {
  const onStorage = (event) => {
    if (event.key === storageKey || event.key === null) update();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, update);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(eventName, update);
  };
}

export function useWorkspace() {
  const db = useSyncExternalStore(subscribe, snapshot, () => initial);
  function saveWorkspace(next) {
    if (snapshot() !== db)
      return { saved: false, persistent: !current.memoryOnly };
    const raw = JSON.stringify(next);
    try {
      localStorage.setItem(storageKey, raw);
      current.memoryOnly = false;
    } catch {
      current.memoryOnly = true;
    }
    current.raw = raw;
    current.data = next;
    window.dispatchEvent(new Event(eventName));
    return { saved: true, persistent: !current.memoryOnly };
  }
  return [db, saveWorkspace];
}

export function clearSellerDrafts() {
  try {
    localStorage.removeItem("unifiedfleet-seller-drafts");
  } catch {}
}
