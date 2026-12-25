import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { accounts } from "../../../cloudflare/accounts";
import { accountsEnv } from "../../../cloudflare/accounts-test-env";
import {
  listStoredDrawings, pruneGallery, saveDrawing, listDrawings,
} from "@/games/ve-doan-tu/client/gallery/gallery-store";
import { api } from "./api";
import type { Profile } from "./contracts";
import { deleteDrawings, loadAccountDrawings } from "./drawings";
import { readState } from "./local-state";
import { signedIn, signOut, syncNow } from "./session";

/** A browser in memory: storage, cookies and the real Worker code. No IndexedDB. */
const env = accountsEnv();
let cookie = "";

function browserStorage() {
  const storage = {} as Record<string, string>;
  Object.defineProperties(storage, {
    getItem: { value: (key: string) => (Object.hasOwn(storage, key) ? storage[key] : null) },
    setItem: { value: (key: string, value: string) => { storage[key] = String(value); } },
    removeItem: { value: (key: string) => { delete storage[key]; } },
  });
  return storage as Record<string, string> & Storage;
}

const storage = browserStorage();

beforeAll(() => {
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    if (init.method !== "GET") headers.set("Origin", "https://site");
    if (cookie) headers.set("Cookie", cookie);
    const response = await accounts(new Request("https://site" + path, { method: init.method, headers, body: init.body }), env);
    const set = response.headers.get("Set-Cookie");
    if (set) cookie = set.includes("Max-Age=0") ? "" : set.split(";")[0];
    return response;
  });
});
afterAll(() => vi.unstubAllGlobals());

const drawing = { matchId: "match_a", order: 0, mode: "classic" as const, group: 1, groupLabel: "Vòng 1", word: "con mèo", drawer: "Bi", ops: [] };
const longAfter = () => Date.now() + 4 * 24 * 60 * 60 * 1000;

it("removes guest drawings without signing in and ignores repeated match snapshots", async () => {
  const guest = { ...drawing, matchId: "guest" };
  saveDrawing(guest);
  await deleteDrawings(undefined, "guest:0");
  saveDrawing(guest);
  expect(await listDrawings()).toEqual([]);
});

it("deletes one picture and then all matches without restoring them on sync", async () => {
  const made = await api<{ profile: Profile }>("register", {
    method: "POST", json: { username: "delete_test", password: "mat-khau-dai", name: "An" },
  });
  if (!made.ok) throw new Error(made.message);
  const { profile } = made.data;
  await signedIn(profile);
  saveDrawing(drawing);
  saveDrawing({ ...drawing, matchId: "other" });
  await syncNow();
  await expect(deleteDrawings("another", null)).rejects.toThrow();
  await deleteDrawings(profile.username, "match_a:0");
  saveDrawing(drawing);
  await syncNow();
  await loadAccountDrawings();
  expect((await listDrawings()).map(r => r.id)).toEqual(["other:0"]);
  await deleteDrawings(profile.username, null);
  await syncNow();
  await loadAccountDrawings();
  expect(await listDrawings()).toEqual([]);
  expect(readState()?.drawings).toEqual({});
  await signOut();
});

it("moves a guest's saves into the account, cleans only the browser, and brings them back", async () => {
  storage.setItem("lat-dat:look", '{"hat":1}');
  storage.setItem("lat-dat:progress:1:isle:1:old", JSON.stringify({ savedAt: 1 }));
  storage.setItem("lat-dat:progress:1:isle:1:new", JSON.stringify({ savedAt: 2 }));
  storage.setItem("lat-dat:quality", "low");
  saveDrawing(drawing);
  expect(await syncNow()).toBe("guest");

  const made = await api<{ profile: Profile }>("register", {
    method: "POST", json: { username: "bi_ve", password: "mat-khau-dai", name: "Bình", nickname: "Bi" },
  });
  if (!made.ok) throw new Error(made.message);
  expect(await signedIn(made.data.profile)).toBe("done");
  expect(storage.getItem("kgt-player-name")).toBe("Bi");
  const saved = await api<{ entries: Record<string, string> }>("data");
  expect(saved.ok && Object.keys(saved.data.entries).sort()).toEqual(["lat-dat:look", "lat-dat:progress:1:isle:1:new"]);

  // Three idle days: the browser copy goes, the account keeps it.
  await pruneGallery(longAfter());
  expect(await listStoredDrawings()).toEqual([]);
  expect(await loadAccountDrawings()).toBe(true);
  expect((await listDrawings()).map((record) => record.word)).toEqual(["con mèo"]);

  expect(await signOut()).toEqual({ ok: true });
  expect(readState()).toBeNull();
  expect(storage.getItem("lat-dat:look")).toBeNull();
  expect(storage.getItem("kgt-player-name")).toBeNull();
  expect(storage.getItem("lat-dat:quality")).toBe("low");
  expect(await listDrawings()).toEqual([]);

  const back = await api<{ profile: Profile }>("login", { method: "POST", json: { username: "bi_ve", password: "mat-khau-dai" } });
  if (!back.ok) throw new Error(back.message);
  expect(await signedIn(back.data.profile)).toBe("done");
  expect(storage.getItem("lat-dat:look")).toBe('{"hat":1}');
  await loadAccountDrawings();
  expect((await listDrawings()).map((record) => record.id)).toEqual(["match_a:0"]);
});

it("keeps a drawing the account does not have yet, and never hands one account's saves to another", async () => {
  saveDrawing({ ...drawing, matchId: "match_b", word: "con chó" });
  await pruneGallery(longAfter());
  expect((await listStoredDrawings()).map((record) => record.matchId)).toEqual(["match_b"]);
  expect(await syncNow()).toBe("done");

  storage.setItem("kgt:tank-maze:keys:v1", "of-bi");
  const other = await api<{ profile: Profile }>("register", {
    method: "POST", json: { username: "lan", password: "mat-khau-khac", name: "Lan", nickname: "" },
  });
  if (!other.ok) throw new Error(other.message);
  expect(await signedIn(other.data.profile)).toBe("done");
  expect(storage.getItem("kgt:tank-maze:keys:v1")).toBeNull();
  const saved = await api<{ entries: Record<string, string> }>("data");
  expect(saved.ok && saved.data.entries).toEqual({});
  const drawings = await api<{ drawings: unknown[] }>("drawings");
  expect(drawings.ok && drawings.data.drawings).toEqual([]);
});
