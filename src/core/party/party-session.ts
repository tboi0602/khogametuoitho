"use client";

// One shared room per tab. It lives outside React so it survives the client-side moves
// between /phong-chung/ and a game's /play/ page: the group stays together while a game
// room opens and closes. A reload or a new tab starts without it.
import type { Peer } from "peerjs";
import type { PeerHost } from "@/core/network/peer-adapter";
import type { Transport } from "@/core/network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import { createRoomCode, hostPeerId, normalizeRoomCode, randomId } from "@/core/room/room";
import { getGame, type GameId } from "@/games/catalog";
import { PARTY_ROOM_KIND, parsePartyMessage, partyMessage } from "./party-messages";
import { addPartyMember, cleanPartyName, endPartyGame, launchPartyGame, openParty, pickPartyGame, removePartyMember, type PartyState } from "./party-state";

export type PartyView = {
  status: "idle" | "connecting" | "open" | "closed";
  role: "host" | "guest" | null;
  memberId: string;
  state: PartyState | null;
  error: string;
  /** A code that turned out to be a game room, so the page can send the player there. */
  gameRoom: { gameId: GameId; code: string } | null;
};

const idle: PartyView = { status: "idle", role: null, memberId: "", state: null, error: "", gameRoom: null };
let view: PartyView = idle;
const listeners = new Set<() => void>();
let teardown: (() => void) | null = null;
/** Only the host tab holds the authoritative state. */
let hostState: { get(): PartyState; update(next: PartyState): void } | null = null;
/** The game this tab should open next on /play/, taken once by the game page. */
let entry: { gameId: GameId; role: "host" | "guest"; name: string; room?: string; launchId?: string } | null = null;
/** The last game this guest followed, so coming back to the shared room does not bounce them out again. */
let followed = "";
let followedGameId = "";

function set(next: Partial<PartyView>) {
  view = { ...view, ...next };
  listeners.forEach((notify) => notify());
}

export const partyView = () => view;
export const idlePartyView = () => idle;
export function subscribeParty(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const HOST_KEY = "kgt-party-host";

export function leaveParty() {
  const stop = teardown;
  teardown = null;
  hostState = null;
  entry = null;
  followed = "";
  followedGameId = "";
  try { sessionStorage.removeItem(HOST_KEY); } catch { /* Storage may be disabled. */ }
  stop?.();
  view = idle;
  listeners.forEach((notify) => notify());
}

function myName() {
  return view.state?.members.find((member) => member.id === view.memberId)?.name ?? "";
}

export async function createParty(rawName: string, preferredCode?: string) {
  leaveParty();
  const name = cleanPartyName(rawName);
  const controller = new AbortController();
  set({ status: "connecting", role: "host", error: "" });
  let host: PeerHost | null = null;
  teardown = () => { controller.abort(); host?.close(); };
  try {
    const { createPeerHost } = await import("@/core/network/peer-adapter");
    let code = normalizeRoomCode(preferredCode ?? "").length === 4 ? normalizeRoomCode(preferredCode!) : createRoomCode();
    for (let attempt = 0; attempt < 3 && !host; attempt += 1) {
      try { host = await createPeerHost(hostPeerId(code), controller.signal); }
      catch (cause) {
        if (controller.signal.aborted || attempt === 2) throw cause;
        code = createRoomCode();
      }
    }
    if (!host || controller.signal.aborted) { host?.close(); return; }
    try { sessionStorage.setItem(HOST_KEY, code); } catch { /* Storage may be disabled. */ }
    const hostId = randomId("party");
    const guests = new Map<string, Transport>();
    let state = openParty(code, randomId("party-session"), hostId, name);
    const broadcast = (next: PartyState) => {
      state = next;
      set({ state: next });
      const message = partyMessage("PARTY_STATE", { state: next });
      guests.forEach((guest) => guest.send(message));
    };
    const stop = host.onConnection((transport) => {
      let id = "";
      const offMessages = transport.subscribe((raw) => {
        const lookup = parseProtocolMessage(raw);
        if (lookup?.type === "ROOM_LOOKUP") {
          if (lookup.roomCode === state.code) transport.send({ type: "ROOM_GAME", protocol: PROTOCOL_VERSION, roomCode: state.code, payload: { gameId: PARTY_ROOM_KIND } });
          return;
        }
        const message = parsePartyMessage(raw);
        if (!message) return;
        if (message.type === "PARTY_HELLO" && !id && message.code === state.code) {
          const guestId = randomId("party");
          try {
            const next = addPartyMember(state, guestId, message.payload.name);
            id = guestId;
            guests.set(id, transport);
            transport.send(partyMessage("PARTY_WELCOME", { memberId: id, state: next }));
            broadcast(next);
          } catch {
            transport.send(partyMessage("PARTY_CLOSED", { message: "Phòng chung đã đủ 10 người." }));
          }
        }
        if (message.type === "PARTY_LEAVE" && id) {
          guests.delete(id);
          broadcast(removePartyMember(state, id));
          id = "";
          transport.close();
        }
      });
      const offStatus = transport.subscribeStatus((status) => {
        if ((status === "closed" || status === "error") && id) {
          guests.delete(id);
          broadcast(removePartyMember(state, id));
          id = "";
        }
      });
      const previous = teardown;
      teardown = () => { offMessages(); offStatus(); previous?.(); };
    });
    const previous = teardown;
    teardown = () => {
      stop();
      const goodbye = partyMessage("PARTY_CLOSED", { message: "Chủ phòng đã đóng phòng chung." });
      guests.forEach((guest) => guest.send(goodbye));
      const open = [...guests.values()];
      guests.clear();
      // Closing at once can cut off the goodbye still in the send buffer.
      setTimeout(() => { open.forEach((guest) => guest.close()); previous?.(); }, 250);
    };
    hostState = {
      get: () => state,
      update: broadcast,
    };
    set({ status: "open", memberId: hostId, state, error: "" });
  } catch (cause) {
    if (controller.signal.aborted) return;
    teardown?.();
    teardown = null;
    set({ status: "closed", error: cause instanceof Error ? cause.message : "Không mở được phòng chung. Hãy thử lại." });
  }
}

export async function joinParty(rawCode: string, rawName: string) {
  leaveParty();
  const code = normalizeRoomCode(rawCode);
  const name = cleanPartyName(rawName) || "Khách " + createRoomCode();
  if (code.length !== 4) { set({ status: "closed", role: "guest", error: "Mã phòng cần đủ 4 chữ số." }); return; }
  const controller = new AbortController();
  set({ status: "connecting", role: "guest", error: "", gameRoom: null });
  let link: { peer: Peer; transport: Transport } | null = null;
  let offs: Array<() => void> = [];
  teardown = () => {
    controller.abort();
    offs.forEach((off) => off());
    offs = [];
    if (!link) return;
    const { peer, transport } = link;
    transport.send(partyMessage("PARTY_LEAVE", {}));
    setTimeout(() => { transport.close(); peer.destroy(); }, 250);
  };
  const fail = (error: string, gameRoom: PartyView["gameRoom"] = null) => {
    const stop = teardown;
    teardown = null;
    stop?.();
    entry = null;
    set({ status: "closed", error, gameRoom });
  };
  const timer = setTimeout(() => { if (view.status === "connecting") fail("Phòng chung chưa phản hồi. Kiểm tra mã hoặc hỏi xem chủ phòng còn mở tab không."); }, 20_000);
  offs.push(() => clearTimeout(timer));
  try {
    const { connectToPeer } = await import("@/core/network/peer-adapter");
    const next = await connectToPeer(hostPeerId(code), controller.signal);
    if (controller.signal.aborted) { next.transport.close(); next.peer.destroy(); return; }
    link = next;
    const { transport } = next;
    offs.push(transport.subscribe((raw) => {
      const lookup = parseProtocolMessage(raw);
      if (lookup?.type === "ROOM_GAME" && lookup.roomCode === code && lookup.payload.gameId !== PARTY_ROOM_KIND) {
        const game = getGame(lookup.payload.gameId);
        return fail(game ? `Mã ${code} là phòng ${game.name}, không phải phòng chung.` : "Mã này không phải phòng chung.", game ? { gameId: game.id, code } : null);
      }
      const message = parsePartyMessage(raw);
      if (!message) return;
      if (message.type === "PARTY_WELCOME") {
        clearTimeout(timer);
        set({ status: "open", memberId: message.payload.memberId, state: message.payload.state, error: "" });
        // Someone who arrives while the group is already playing can still join that game.
        followed = "";
      }
      if (message.type === "PARTY_STATE" && view.status === "open") set({ state: message.payload.state });
      if (message.type === "PARTY_CLOSED") fail(message.payload.message);
    }));
    offs.push(transport.subscribeStatus((status) => {
      if (status === "connected") {
        transport.send({ type: "ROOM_LOOKUP", protocol: PROTOCOL_VERSION, roomCode: code, payload: {} });
        transport.send(partyMessage("PARTY_HELLO", { name }, { code }));
      }
      if (status === "closed" || status === "error") {
        link = null;
        fail(view.status === "open" ? "Mất kết nối với phòng chung. Chủ phòng có thể đã đóng tab." : transport.errorMessage || "Không tìm thấy phòng chung. Kiểm tra mã hoặc hỏi xem chủ phòng còn online không.");
      }
    }));
  } catch (cause) {
    if (controller.signal.aborted) return;
    fail(cause instanceof Error ? cause.message : "Không vào được phòng chung. Hãy thử lại.");
  }
}

/** The room code a host tab opened last, so a reload can try to open it again. */
export function rememberedHostCode() {
  try { return sessionStorage.getItem(HOST_KEY) ?? ""; } catch { return ""; }
}

export function pickGame(gameId: GameId | null) {
  if (view.role !== "host" || !hostState) return;
  const current = hostState.get();
  const next = pickPartyGame(current, gameId);
  if (next !== current) hostState.update(next);
}

/** The host goes first; the game page reports the new room code with `announcePartyRoom`. */
export function startPartyGame(gameId: GameId) {
  if (view.role !== "host" || view.status !== "open" || !hostState) return null;
  entry = { gameId, role: "host", name: myName() };
  pickGame(gameId);
  return `/play/?game=${gameId}&mode=create`;
}

export function announcePartyRoom(gameId: string, room: string) {
  const game = getGame(gameId);
  if (view.role !== "host" || !hostState || !game) return;
  hostState.update(launchPartyGame(hostState.get(), randomId("launch"), game.id, room));
}

/** The host brings everyone back. Guests see the game gone from the state and come back too. */
export function endPartyRound() {
  if (view.role !== "host" || !hostState) return;
  const current = hostState.get();
  const next = endPartyGame(current);
  if (next !== current) hostState.update(next);
}

/** The game a guest should follow now, or `null`. Marks it followed. */
export function takePartyLaunch() {
  const launch = view.role === "guest" && view.status === "open" ? view.state?.launch : null;
  if (!launch || launch.launchId === followed) return null;
  return followPartyLaunch();
}

/** A guest opens the group's running game by hand, for instance after leaving it. */
export function followPartyLaunch() {
  const launch = view.role === "guest" && view.status === "open" ? view.state?.launch : null;
  if (!launch) return null;
  followed = launch.launchId;
  followedGameId = launch.gameId;
  entry = { gameId: launch.gameId, role: "guest", name: myName(), room: launch.room, launchId: launch.launchId };
  return `/play/?game=${launch.gameId}&room=${launch.room}`;
}

/** Read once by the game page: open or join this game for the shared room. */
export function takePartyEntry(gameId: string) {
  if (!entry || entry.gameId !== gameId || view.status !== "open") return null;
  const taken = entry;
  entry = null;
  return taken;
}

/** The game this guest last opened from the shared room. */
export function followedGame() {
  return followedGameId;
}
