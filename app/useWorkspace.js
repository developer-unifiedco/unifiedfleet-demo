"use client";

import { useSyncExternalStore } from "react";
import { demoBusinessDate, seedWorkspace } from "./workspace";

const storageKey = "unifiedfleet-admin-demo-v1";
const draftKey = "unifiedfleet-seller-drafts";
const eventName = "unifiedfleet-workspace";

// The prerender and hydration snapshots must agree even when opened on another day.
const serverSeed = seedWorkspace("2026-11-25");
let demo = serverSeed;
const current = {
  raw: null,
  data: null,
  pristine: false,
  memoryOnly: false,
};

function todaysDemo() {
  const date = demoBusinessDate();
  if (demo.settings.date !== date) demo = seedWorkspace(date);
  return demo;
}

function remember(raw, data) {
  const date = data?.settings.date;
  const validDate =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));

  current.raw = raw;
  current.data = data;
  // Replace only the untouched fixture and keep records people have entered.
  current.pristine = Boolean(
    validDate && raw === JSON.stringify(seedWorkspace(date)),
  );
}

function snapshot() {
  if (current.memoryOnly) return current.data;

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== current.raw) {
      let candidate;
      try {
        candidate = JSON.parse(raw);
      } catch {}
      const data =
        candidate?.users?.length && candidate.settings ? candidate : null;
      remember(raw, data);
    }
  } catch {}

  return current.data && !current.pristine ? current.data : todaysDemo();
}

function subscribe(update) {
  const onStorage = (event) => {
    if (event.key === storageKey || event.key === null) update();
  };
  const clock = setInterval(update, 60000);
  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", update);
  window.addEventListener(eventName, update);
  return () => {
    clearInterval(clock);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", update);
    window.removeEventListener(eventName, update);
  };
}

export function useWorkspace() {
  const db = useSyncExternalStore(subscribe, snapshot, () => serverSeed);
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
    remember(raw, next);
    window.dispatchEvent(new Event(eventName));
    return { saved: true, persistent: !current.memoryOnly };
  }
  return [db, saveWorkspace];
}

export function clearSellerDrafts() {
  try {
    localStorage.removeItem(draftKey);
  } catch {}
}
