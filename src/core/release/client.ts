"use client";
import { useSyncExternalStore } from "react";
import { testPolicy, type Policy } from "./policy";

const empty: Policy = {};
const pending: Policy = {};
const dev = process.env.NODE_ENV === "development";
let current = dev ? testPolicy : pending;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval>;
let loading: Promise<Policy> | undefined;

export function policyNow() { return current; }
export function refreshPolicy() {
  if (dev) return Promise.resolve(current);
  return loading ??= readPolicy().finally(() => { loading = undefined; });
}
async function readPolicy() {
  let next = empty;
  try {
    const response = await fetch("/api/releases", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      const data = await response.json();
      if (data && typeof data === "object" && Object.values(data).every(Array.isArray)) next = data;
    }
  } catch { /* Leave active matches mounted, deny new starts until recovery. */ }
  if (current === pending || JSON.stringify(current) !== JSON.stringify(next) || (current === empty) !== (next === empty)) {
    current = next;
    listeners.forEach(notify => notify());
  }
  return next;
}
function poll() { if (!document.hidden) void refreshPolicy(); }
function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!dev && listeners.size === 1) {
    poll();
    timer = setInterval(poll, 15000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    }
  };
}
export function usePolicy() { return useSyncExternalStore(subscribe, policyNow, () => pending); }
export function policyStatus(policy: Policy) {
  return policy === pending ? "Đang kiểm tra chế độ…" : policy === empty ? "Chưa kết nối được máy chủ" : null;
}
