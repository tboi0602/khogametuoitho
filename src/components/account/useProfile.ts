"use client";

import { useSyncExternalStore } from "react";
import type { Profile } from "@/core/account/contracts";
import { CHANGED_EVENT, readState } from "@/core/account/local-state";

let cached: { text: string; profile: Profile | null } = { text: "null", profile: null };

/** Same object until the profile really changes, as useSyncExternalStore requires. */
function snapshot() {
  const profile = readState()?.profile ?? null;
  const text = JSON.stringify(profile);
  if (text !== cached.text) cached = { text, profile };
  return cached.profile;
}

function subscribe(change: () => void) {
  window.addEventListener(CHANGED_EVENT, change);
  window.addEventListener("storage", change);
  return () => {
    window.removeEventListener(CHANGED_EVENT, change);
    window.removeEventListener("storage", change);
  };
}

export const useProfile = () => useSyncExternalStore(subscribe, snapshot, () => null);
